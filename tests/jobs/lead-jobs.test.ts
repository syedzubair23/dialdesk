import { beforeEach, describe, expect, it } from "vitest";
import { hasTestDb } from "../db-env";
import { testDb } from "../fixtures/leads";
import { addJob } from "../fixtures/service";
import { TODAY, TUESDAY, world } from "./world";
import { JOB_COUNTS_SQL, jobCounts, jobsForLead } from "@/features/jobs/reads";

describe.skipIf(!hasTestDb)("jobCounts and jobsForLead", () => {
  let w: Awaited<ReturnType<typeof world>>;
  beforeEach(async () => { w = await world(); });

  it("counts today's open jobs and past assigned jobs", async () => {
    await addJob({ lead_id: w.leadA, scheduled_date: TODAY });
    await addJob({ lead_id: w.leadA, scheduled_date: TODAY, status: "assigned", slot_id: 1 });
    await addJob({ lead_id: w.leadB, scheduled_date: TODAY, status: "done", slot_id: 1 });
    await addJob({ lead_id: w.leadB, scheduled_date: TODAY, status: "cancelled" });
    await addJob({ lead_id: w.leadB, scheduled_date: TUESDAY });
    await addJob({ lead_id: w.leadB, scheduled_date: "2026-11-29", status: "assigned", slot_id: 1 });
    await addJob({ lead_id: w.leadB, scheduled_date: "2026-11-29", status: "done", slot_id: 1 });
    await addJob({ lead_id: w.leadB, scheduled_date: "2026-11-29" });
    expect(await jobCounts(TODAY)).toEqual({ today: 2, needsConfirming: 1 });
  });

  it("jobsForLead returns every status, newest date first, for that lead only", async () => {
    const a = await addJob({ lead_id: w.leadA, scheduled_date: "2026-11-20", status: "done", slot_id: 1 });
    const b = await addJob({ lead_id: w.leadA, scheduled_date: TUESDAY, status: "cancelled" });
    const c = await addJob({ lead_id: w.leadA, scheduled_date: TODAY });
    await addJob({ lead_id: w.leadB, scheduled_date: TODAY });
    expect((await jobsForLead(w.leadA)).map((j) => j.id)).toEqual([b, c, a]);
  });
});

describe.skipIf(!hasTestDb)("jobCounts query plan", () => {
  it("reads only open jobs up to today through the status index", async () => {
    const rows = await testDb().all(`EXPLAIN QUERY PLAN ${JOB_COUNTS_SQL}`, [TODAY, TODAY, TODAY]);
    const plan = rows.map((r) => String(r.detail)).join(" | ");
    expect(plan).not.toMatch(/SCAN (jobs|j)/);
    expect(plan).toMatch(/ix_jobs_status/);
  });
});
