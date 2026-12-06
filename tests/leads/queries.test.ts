import { beforeEach, describe, expect, it } from "vitest";
import { hasTestDb } from "../db-env";
import { resetLeads, testDb } from "../fixtures/leads";
import { getLead, listLeads } from "@/features/leads/queries";

const caller = { id: "u1", name: "A", email: "a@x.pk", role: "caller" as const };
const admin = { id: "a1", name: "Z", email: "z@x.pk", role: "admin" as const };

describe.skipIf(!hasTestDb)("leads queries", () => {
  let ids: Record<string, number>;
  beforeEach(async () => {
    const fx = Array.from({ length: 30 }, (_, i) => ({ key: `m${i}`, owner_id: "u1", score: 100 - i }));
    ids = await resetLeads([...fx, { key: "aslam", owner_id: "u1", name: "Muhammad Aslam", phones: ["0321-7654321"], score: 0 },
      { key: "other", owner_id: "u2", name: "Someone Else" }, { key: "free", owner_id: null, name: "Free Lead" }]);
    const db = testDb();
    await db.run("UPDATE leads SET consumer_ref = '24 11234 9000710' WHERE lead_key = 'aslam'");
  });

  it("search by phone digits", async () => {
    const { rows } = await listLeads(caller, { scope: "mine", region: "any", page: 1, q: "03217654321" });
    expect(rows.map((r) => r.lead_key)).toEqual(["aslam"]);
  });

  it("search by ref with or without spaces", async () => {
    expect((await listLeads(caller, { scope: "mine", region: "any", page: 1, q: "24112349000710" })).rows).toHaveLength(1);
    expect((await listLeads(caller, { scope: "mine", region: "any", page: 1, q: "24 11234 9000710" })).rows).toHaveLength(1);
  });

  it("search by name", async () => {
    expect((await listLeads(caller, { scope: "mine", region: "any", page: 1, q: "aslam" })).rows[0].lead_key).toBe("aslam");
  });

  it("page 2 offsets by 25", async () => {
    const p1 = await listLeads(caller, { scope: "mine", region: "any", page: 1 });
    const p2 = await listLeads(caller, { scope: "mine", region: "any", page: 2 });
    expect([p1.rows.length, p1.hasMore, p2.rows.length, p2.hasMore]).toEqual([25, true, 6, false]);
    expect([p1.total, p2.total]).toEqual([31, 31]);
  });

  it("filters by the displayed status and DISCO", async () => {
    await testDb().run("UPDATE leads SET region = 'MEPCO', dnc = 1 WHERE lead_key = 'aslam'");
    const filters = { scope: "mine", region: "MEPCO", page: 1 } as const;
    expect(await listLeads(caller, { ...filters, status: "new" })).toMatchObject({ rows: [], total: 0 });
    expect(await listLeads(caller, { ...filters, status: "dnc" })).toMatchObject({
      rows: [{ lead_key: "aslam" }], total: 1,
    });
    expect((await listLeads(caller, { ...filters, region: "LESCO", status: "new" })).total).toBe(30);
  });

  it("sorts across pages and keeps missing values last", async () => {
    await testDb().run("UPDATE leads SET size = CASE lead_key WHEN 'aslam' THEN 20 WHEN 'm0' THEN 5 END");
    const filters = { scope: "mine", region: "any", page: 1, sort: "size" } as const;
    for (const [direction, expected] of [["asc", "m0"], ["desc", "aslam"]] as const) {
      const { rows, total } = await listLeads(caller, { ...filters, direction });
      expect(rows[0].lead_key).toBe(expected);
      expect(rows[2].size).toBeNull();
      expect(total).toBe(31);
    }
  });

  it("caller sees only their own; admin with scope all sees everyone", async () => {
    expect(await listLeads(caller, { scope: "all", region: "any", page: 1, q: "Someone" })).toMatchObject({ rows: [], total: 0 });
    expect((await listLeads(admin, { scope: "all", region: "any", page: 1, q: "Someone" })).total).toBe(1);
  });

  it("caller cannot open another caller's lead", async () => {
    expect(await getLead(caller, ids.other)).toBeNull();
    expect(await getLead(caller, ids.free)).toBeNull(); // pull, don't browse: callers only open their own leads
    expect((await getLead(admin, ids.other))?.lead.name).toBe("Someone Else");
  });

  it("lists each lead's link", async () => {
    await testDb().run("UPDATE leads SET source_url = 'https://example.com/aslam' WHERE id = ?", [ids.aslam]);
    const { rows } = await listLeads(caller, { scope: "mine", region: "any", page: 1 });
    expect(rows.find((row) => row.id === ids.aslam)?.source_url).toBe("https://example.com/aslam");
    expect(rows.find((row) => row.id === ids.m29)?.source_url).toBeNull();
  });

  it("detail includes the call history", async () => {
    const db = testDb();
    await db.run("INSERT INTO calls (lead_id, user_id, outcome, note) VALUES (?, 'u1', 'no_answer', 'busy')", [ids.aslam]);
    const d = await getLead(caller, ids.aslam);
    expect(d?.calls.map((c) => [c.outcome, c.note])).toEqual([["no_answer", "busy"]]);
  });

  describe("extra filters", () => {
    const NOW = new Date("2026-11-29T10:00:00Z");
    const base = { scope: "all" as const, page: 1, region: "any" };
    const keys = async (f: Parameters<typeof listLeads>[1]) =>
      (await listLeads(admin, f, NOW)).rows.map((r) => r.lead_key).sort();
    beforeEach(async () => {
      await resetLeads([
        { key: "nophone", phones: [], size: 5, owner_id: "u1" },
        { key: "big", size: 60, owner_id: "u2", next_follow_up_at: "2026-11-28T09:00:00Z" },
        { key: "mid", size: 20, next_follow_up_at: "2026-11-29T12:00:00Z", phones: ["0321-5550000"] },
        { key: "nosite", size: 30, next_follow_up_at: "2026-12-03T06:00:00Z" },
      ]);
      await testDb().run("UPDATE leads SET site_location = 'Plot 1' WHERE lead_key != 'nosite'");
      await testDb().run("INSERT INTO shared_phones (digits, lead_count) VALUES ('03215550000', 9)");
    });

    it("phone: missing, has, installer", async () => {
      expect(await keys({ ...base, phone: ["missing"] })).toEqual(["nophone"]);
      expect(await keys({ ...base, phone: ["installer"] })).toEqual(["mid"]);
      expect(await keys({ ...base, phone: ["has"] })).toEqual(["big", "mid", "nosite"]);
    });
    it("values within one field are OR, fields are AND", async () => {
      expect(await keys({ ...base, follow: ["overdue", "none"] })).toEqual(["big", "nophone"]);
      expect(await keys({ ...base, follow: ["overdue", "none"], phone: ["has"] })).toEqual(["big"]);
    });
    it("system size range includes both ends; open ends work", async () => {
      expect(await keys({ ...base, size: "20-30" })).toEqual(["mid", "nosite"]);
      expect(await keys({ ...base, size: "50-" })).toEqual(["big"]);
      expect(await keys({ ...base, size: "-10" })).toEqual(["nophone"]);
    });
    it("follow-up: overdue, today (Karachi), next 7 days, none", async () => {
      expect(await keys({ ...base, follow: ["overdue"] })).toEqual(["big"]);
      expect(await keys({ ...base, follow: ["today"] })).toEqual(["mid"]);
      expect(await keys({ ...base, follow: ["week"] })).toEqual(["mid", "nosite"]);
      expect(await keys({ ...base, follow: ["none"] })).toEqual(["nophone"]);
    });
    it("owner and missing details", async () => {
      expect(await keys({ ...base, owner: ["u2", "none"] })).toEqual(["big", "mid", "nosite"]);
      expect(await keys({ ...base, missing: ["site"] })).toEqual(["nosite"]);
    });
  });
});
