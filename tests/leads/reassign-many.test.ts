import { beforeEach, describe, expect, it } from "vitest";
import { hasTestDb } from "../db-env";
import { resetLeads, testDb } from "../fixtures/leads";
import { reassignMany } from "@/features/leads/reassign";

const owners = async () => (await testDb().all("SELECT lead_key, owner_id, lease_until, version FROM leads ORDER BY lead_key"))
  .map((r) => [r.lead_key, r.owner_id, r.lease_until, r.version]);

describe.skipIf(!hasTestDb)("reassignMany", () => {
  let ids: Record<string, number>;
  beforeEach(async () => {
    ids = await resetLeads([{ key: "a" }, { key: "b", owner_id: "u1", lease_until: "2026-11-29T10:30:00Z" }, { key: "c" }]);
  });

  it("moves every selected lead to the caller and clears leases", async () => {
    const r = await reassignMany([{ leadId: ids.a, version: 0 }, { leadId: ids.b, version: 0 }], "u2", "admin");
    expect(r).toEqual({ moved: 2, skipped: 0 });
    expect(await owners()).toEqual([["a", "u2", null, 1], ["b", "u2", null, 1], ["c", null, null, 0]]);
  });

  it("skips a lead that changed since the page loaded", async () => {
    await testDb().run("UPDATE leads SET version = 3 WHERE id = ?", [ids.a]);
    const r = await reassignMany([{ leadId: ids.a, version: 0 }, { leadId: ids.c, version: 0 }], "u2", "admin");
    expect(r).toEqual({ moved: 1, skipped: 1 });
    expect((await owners())[0][1]).toBeNull();
  });

  it("null puts the leads back in the queue", async () => {
    expect(await reassignMany([{ leadId: ids.b, version: 0 }], null, "admin")).toEqual({ moved: 1, skipped: 0 });
    expect((await owners())[1][1]).toBeNull();
  });
});
