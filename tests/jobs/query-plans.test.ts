import { describe, expect, it } from "vitest";
import { hasTestDb } from "../db-env";
import { testDb } from "../fixtures/leads";
import { BUSY_SQL, overlapArgs } from "@/features/jobs/reads";
import { freeGuard } from "@/features/jobs/write-guard";
import { LIST_SQL, UNREAD_SQL } from "@/features/notifications/queries";
import { searchSql } from "@/features/jobs/lead-search";

const plan = async (sql: string, args: (string | number)[]) =>
  (await testDb().all(`EXPLAIN QUERY PLAN ${sql}`, args)).map((r) => String(r.detail)).join(" | ");

describe.skipIf(!hasTestDb)("overlap checks start from the day index", () => {
  it("busyWorkers searches jobs by day and time, never scanning jobs", async () => {
    const p = await plan(BUSY_SQL, [...overlapArgs("2026-12-01", "08:00", 90), 0]);
    expect(p).not.toMatch(/\bSCAN (jobs|o)\b/);
    expect(p).toMatch(/ix_jobs_day_time|ix_jobs_day/);
  });

  it("freeGuard searches jobs by day and time, never scanning jobs", async () => {
    const p = await plan(`SELECT 1 WHERE ${freeGuard(2)}`, [...overlapArgs("2026-12-01", "08:00", 90), 0, 1, 2]);
    expect(p).not.toMatch(/\bSCAN (jobs|o)\b/);
    expect(p).toMatch(/ix_jobs_day_time|ix_jobs_day/);
  });
});

describe.skipIf(!hasTestDb)("customer search", () => {
  it("a phone search starts from the lead_phones key, never scanning leads", async () => {
    const q = searchSql("03001234")!;
    const p = await plan(q.sql, q.args);
    expect(p).not.toMatch(/SCAN (leads|l)/);
    expect(p).toMatch(/lead_phones/);
  });
});

describe.skipIf(!hasTestDb)("notifications", () => {
  it("the unread count and the list search by ix_notifications_user", async () => {
    const count = await plan(UNREAD_SQL, ["u"]);
    expect(count).toMatch(/ix_notifications_user/);
    const list = await plan(LIST_SQL, ["u", 20]);
    expect(list).toMatch(/ix_notifications_user/);
    expect(list).not.toMatch(/SCAN notifications/);
  });
});
