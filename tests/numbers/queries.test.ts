import { beforeEach, describe, expect, it } from "vitest";
import { hasTestDb } from "../db-env";
import { resetLeads, testDb } from "../fixtures/leads";
import { numbers } from "@/features/numbers/queries";
import { handOverAll, ownedCount, reassign } from "@/features/leads/reassign";

const NOW = new Date("2026-11-29T10:00:00Z"); // 15:00 Karachi; Karachi day began 2026-11-28T19:00Z

describe.skipIf(!hasTestDb)("numbers and reassign", () => {
  let ids: Record<string, number>;
  beforeEach(async () => {
    ids = await resetLeads([{ key: "a", status: "booked" }, { key: "b", status: "booked" }, { key: "c", dnc: 1 }, { key: "d", owner_id: "u1", status: "contacted" }]);
    const db = testDb();
    for (const at of ["2026-11-29T09:00:00.000Z", "2026-11-28T19:30:00.000Z", "2026-11-28T18:30:00.000Z"]) {
      await db.run("INSERT INTO calls (lead_id, user_id, outcome, created_at) VALUES (?, 'u-numbers', 'no_answer', ?)", [ids.a, at]);
    }
  });

  it("numbers counts only today's calls in Pakistan time", async () => {
    const n = await numbers(NOW);
    expect(n.callsToday.find((c) => c.userId === "u-numbers")?.count).toBe(2);
    expect(n.recentCalls).toHaveLength(7);
    expect(n.recentCalls.slice(-2)).toEqual([
      { day: "2026-11-28", count: 1 }, { day: "2026-11-29", count: 2 },
    ]);
    expect(n.recentCalls[0].count).toBe(0);
    expect(n.outcomesToday).toContainEqual({ label: "No answer", count: 2 });
    expect(n.outcomesToday).toContainEqual({ label: "Booked", count: 0 });
    expect(n.byStatus).toMatchObject({ booked: 2, contacted: 1, dnc: 1 });
  });

  it("reassign respects version", async () => {
    expect(await reassign(ids.d, 5, "u2", "admin")).toEqual({ ok: false, error: "This lead changed. Reload to see the latest." });
    expect(await reassign(ids.d, 0, "u2", "admin")).toEqual({ ok: true });
    const row = await testDb().get("SELECT owner_id, lease_until, version FROM leads WHERE id = ?", [ids.d]);
    expect([row.owner_id, row.lease_until, row.version]).toEqual(["u2", null, 1]);
  });

  it("reassign to nobody returns the lead to the queue", async () => {
    await reassign(ids.d, 0, null, "admin");
    expect((await testDb().get("SELECT owner_id FROM leads WHERE id = ?", [ids.d])).owner_id).toBeNull();
  });
});

describe.skipIf(!hasTestDb)("hand over on deactivation", () => {
  it("moves every lead a caller owns, clearing leases", async () => {
    await resetLeads([
      { key: "x1", owner_id: "gone", status: "contacted", next_follow_up_at: "2026-12-01T06:00:00.000Z" },
      { key: "x2", owner_id: "gone", lease_until: "2026-11-29T10:30:00.000Z" },
      { key: "x3", owner_id: "stays" },
    ]);
    expect(await ownedCount("gone")).toBe(2);
    expect(await handOverAll("gone", "new-owner", "admin")).toBe(2);
    const rows = await testDb().all("SELECT lead_key, owner_id, lease_until FROM leads ORDER BY lead_key");
    expect(rows.map((r) => [r.lead_key, r.owner_id, r.lease_until])).toEqual([
      ["x1", "new-owner", null], ["x2", "new-owner", null], ["x3", "stays", null]]);
  });
});
