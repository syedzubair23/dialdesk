import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { hasTestDb } from "../db-env";
import { resetLeads, testDb } from "../fixtures/leads";
import { handOverAll, reassign, reassignMany } from "@/features/leads/reassign";

const ids = ["ntf4-sana", "ntf4-ali", "ntf4-bilal", "ntf4-admin"];
const cleanup = () => testDb().batch(["DELETE FROM notifications WHERE user_id LIKE 'ntf4-%'",
  "UPDATE leads SET owner_id = NULL WHERE owner_id LIKE 'ntf4-%'", ...ids.map((id) => ({ sql: "DELETE FROM user WHERE id = ?", args: [id] }))], "immediate");
async function seedUsers() {
  await cleanup();
  const now = new Date().toISOString();
  await testDb().batch(ids.map((id) => ({
    sql: "INSERT INTO user (id, name, email, emailVerified, createdAt, updatedAt, role, banned) VALUES (?, ?, ?, 1, ?, ?, ?, 0)",
    args: [id, id.replace("ntf4-", "").replace(/^./, (c) => c.toUpperCase()), `${id}@x.test`, now, now, id === "ntf4-admin" ? "admin" : "caller"] })), "immediate");
}
const rows = async (userId: string) =>
  (await testDb().all("SELECT kind, title, href FROM notifications WHERE user_id = ? ORDER BY id", [userId])).map((r) => ({ ...r }));
const everyone = async () => (await testDb().all("SELECT user_id FROM notifications WHERE user_id LIKE 'ntf4-%'")).length;
const owner = async (id: number) => (await testDb().get("SELECT owner_id FROM leads WHERE id = ?", [id])).owner_id;

describe.skipIf(!hasTestDb)("lead move notifications", () => {
  let l: Record<string, number>;
  const v0 = (...keys: string[]) => keys.map((k) => ({ leadId: l[k], version: 0 }));
  beforeEach(async () => {
    await seedUsers();
    l = await resetLeads([
      { key: "s1", owner_id: "ntf4-sana" }, { key: "s2", owner_id: "ntf4-sana" }, { key: "s3", owner_id: "ntf4-sana" },
      { key: "a1", owner_id: "ntf4-ali" }, { key: "a2", owner_id: "ntf4-ali" }, { key: "q1" }, { key: "b1", owner_id: "ntf4-bilal" },
    ]);
  });
  afterAll(async () => { if (hasTestDb) await cleanup(); });

  it("a bulk move writes one row per affected caller with the count", async () => {
    expect(await reassignMany(v0("s1", "s2", "s3", "a1", "a2"), "ntf4-bilal", "ntf4-admin")).toEqual({ moved: 5, skipped: 0 });
    expect(await rows("ntf4-bilal")).toEqual([{ kind: "leads_moved", title: "An admin gave you 5 leads", href: "/leads" }]);
    expect(await rows("ntf4-sana")).toEqual([{ kind: "leads_moved", title: "An admin moved 3 of your leads to Bilal", href: null }]);
    expect(await rows("ntf4-ali")).toEqual([{ kind: "leads_moved", title: "An admin moved 2 of your leads to Bilal", href: null }]);
    expect(await rows("ntf4-admin")).toEqual([]);
  });

  it("bulk with one stale version counts only moved rows", async () => {
    await testDb().run("UPDATE leads SET version = 3 WHERE id = ?", [l.s1]);
    expect(await reassignMany(v0("s1", "s2", "a1"), "ntf4-bilal", "ntf4-admin")).toEqual({ moved: 2, skipped: 1 });
    expect(await rows("ntf4-bilal")).toEqual([{ kind: "leads_moved", title: "An admin gave you 2 leads", href: "/leads" }]);
    expect(await rows("ntf4-sana")).toEqual([{ kind: "leads_moved", title: "An admin moved 1 of your leads to Bilal", href: null }]);
    expect(await rows("ntf4-ali")).toEqual([{ kind: "leads_moved", title: "An admin moved 1 of your leads to Bilal", href: null }]);
  });

  it("a move to the queue tells only the callers who lost leads", async () => {
    expect(await reassignMany(v0("s1", "s2", "q1"), null, "ntf4-admin")).toEqual({ moved: 3, skipped: 0 });
    expect(await rows("ntf4-sana")).toEqual([{ kind: "leads_moved", title: "An admin moved 2 of your leads back to the queue", href: null }]);
    expect(await everyone()).toBe(1);
  });

  it("a single reassign tells the loser and the receiver", async () => {
    expect(await reassign(l.a1, 0, "ntf4-bilal", "ntf4-admin")).toEqual({ ok: true });
    expect(await rows("ntf4-bilal")).toEqual([{ kind: "leads_moved", title: "An admin gave you 1 lead", href: "/leads" }]);
    expect(await rows("ntf4-ali")).toEqual([{ kind: "leads_moved", title: "An admin moved 1 of your leads to Bilal", href: null }]);
  });

  it("a stale single reassign writes nothing", async () => {
    expect(await reassign(l.a1, 9, "ntf4-bilal", "ntf4-admin")).toEqual({ ok: false, error: "This lead changed. Reload to see the latest." });
    expect(await owner(l.a1)).toBe("ntf4-ali");
    expect(await everyone()).toBe(0);
  });

  it("a lead that stays with its owner notifies nobody", async () => {
    expect(await reassign(l.b1, 0, "ntf4-bilal", "ntf4-admin")).toEqual({ ok: true });
    expect(await owner(l.b1)).toBe("ntf4-bilal");
    expect(await everyone()).toBe(0);
  });

  it("the receiver is told only about leads that changed hands", async () => {
    expect(await reassignMany(v0("b1", "s1"), "ntf4-bilal", "ntf4-admin")).toEqual({ moved: 2, skipped: 0 });
    expect(await rows("ntf4-bilal")).toEqual([{ kind: "leads_moved", title: "An admin gave you 1 lead", href: "/leads" }]);
    expect(await rows("ntf4-sana")).toHaveLength(1);
  });

  it("an admin moving their own lead is not notified", async () => {
    await testDb().run("UPDATE leads SET owner_id = 'ntf4-admin' WHERE id = ?", [l.q1]);
    expect(await reassign(l.q1, 0, "ntf4-bilal", "ntf4-admin")).toEqual({ ok: true });
    expect(await owner(l.q1)).toBe("ntf4-bilal");
    expect(await rows("ntf4-admin")).toEqual([]);
    expect(await rows("ntf4-bilal")).toHaveLength(1);
  });

  it("an admin taking leads for themself is not notified, the loser is", async () => {
    expect(await reassign(l.a1, 0, "ntf4-admin", "ntf4-admin")).toEqual({ ok: true });
    expect(await rows("ntf4-admin")).toEqual([]);
    expect(await rows("ntf4-ali")).toEqual([{ kind: "leads_moved", title: "An admin moved 1 of your leads to Admin", href: null }]);
  });

  it("a banned receiver gets nothing", async () => {
    await testDb().run("UPDATE user SET banned = 1 WHERE id = 'ntf4-bilal'");
    expect(await reassign(l.a1, 0, "ntf4-bilal", "ntf4-admin")).toEqual({ ok: true });
    expect(await owner(l.a1)).toBe("ntf4-bilal");
    expect(await rows("ntf4-bilal")).toEqual([]);
    expect(await rows("ntf4-ali")).toHaveLength(1);
  });

  it("a hand-over on deactivation tells the receiver once and the deactivated caller nothing", async () => {
    // setActiveAction hands over first, then bans: the caller is still active while the leads move.
    expect(await handOverAll("ntf4-sana", "ntf4-bilal", "ntf4-admin")).toBe(3);
    expect(await owner(l.s1)).toBe("ntf4-bilal");
    expect(await rows("ntf4-bilal")).toEqual([{ kind: "leads_moved", title: "An admin gave you 3 leads", href: "/leads" }]);
    expect(await rows("ntf4-sana")).toEqual([]);
    await testDb().run("UPDATE user SET banned = 1 WHERE id = 'ntf4-sana'");
    expect(await rows("ntf4-sana")).toEqual([]);
  });

  it("a hand-over of nothing writes nothing", async () => {
    expect(await handOverAll("ntf4-ali", "ntf4-bilal", "ntf4-admin")).toBe(2);
    expect(await handOverAll("ntf4-ali", "ntf4-bilal", "ntf4-admin")).toBe(0);
    expect(await rows("ntf4-bilal")).toHaveLength(1);
  });
});
