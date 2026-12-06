import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { hasTestDb, testClient } from "../db-env";
import { resetLeads, testDb } from "../fixtures/leads";
import { runSweep, type SweepClient } from "@/features/notifications/sweep";

// 10:00 in Karachi (the test config's zone) on Mon 30 Nov.
const NOW = new Date("2026-11-30T05:00:00Z");
const AT = NOW.toISOString();
const users = ["swp-admin", "swp-caller"];
const client = () => testClient() as unknown as SweepClient;
const titles = async () => (await testDb().all("SELECT user_id, kind, title FROM notifications ORDER BY kind, title"))
  .map((r) => [r.user_id, r.kind, r.title]);

async function job(leadId: number, date: string, status: string) {
  await testDb().run(`INSERT INTO jobs (lead_id, scheduled_date, status, source, created_by, created_at, updated_at)
    VALUES (?, ?, ?, 'manual', 'swp-admin', ?, ?)`, [leadId, date, status, AT, AT]);
}

describe.skipIf(!hasTestDb)("runSweep (test DB)", () => {
  let ids: Record<string, number>;
  beforeEach(async () => {
    ids = await resetLeads([{ key: "a", name: "Ali" }, { key: "b", name: "Sara", dnc: 1 }]);
    await testDb().batch([
      ...users.map((id) => ({ sql: "DELETE FROM user WHERE id = ?", args: [id] })),
      { sql: "INSERT INTO user (id, name, email, emailVerified, createdAt, updatedAt, role) VALUES ('swp-admin', 'A', 'swp-a@x.test', 1, ?, ?, 'admin')", args: [AT, AT] },
      { sql: "INSERT INTO user (id, name, email, emailVerified, createdAt, updatedAt, role) VALUES ('swp-caller', 'C', 'swp-c@x.test', 1, ?, ?, 'user')", args: [AT, AT] },
    ], "immediate");
  });
  afterAll(async () => {
    if (hasTestDb) await testDb().batch(["DELETE FROM notifications", ...users.map((id) => ({ sql: "DELETE FROM user WHERE id = ?", args: [id] }))], "immediate");
  });

  it("writes unassigned, overdue and do-not-call rows for admins only, once", async () => {
    await job(ids.a, "2026-12-01", "backlog");
    await job(ids.a, "2026-11-28", "assigned");
    await job(ids.b, "2026-12-03", "backlog");
    expect(await runSweep(client(), NOW)).toEqual({ unassigned_soon: 1, overdue: 1, dnc_open_job: 1 });
    expect(await titles()).toEqual([
      ["swp-admin", "dnc_open_job", "Sara is do-not-call but has an open job"],
      ["swp-admin", "overdue", "Ali's wash on Sat 28 Nov wasn't marked Done"],
      ["swp-admin", "unassigned_soon", "1 wash today or tomorrow has no worker yet"],
    ]);
    await runSweep(client(), NOW);
    expect(await titles()).toHaveLength(3);
  });

  it("prunes notifications older than 30 days", async () => {
    await testDb().run(`INSERT INTO notifications (user_id, kind, title, created_at) VALUES ('swp-admin', 'booking', 'old', '2026-10-01T00:00:00.000Z')`);
    await runSweep(client(), NOW);
    expect(await titles()).toEqual([]);
  });
});
