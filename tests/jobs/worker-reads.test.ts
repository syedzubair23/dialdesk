import { beforeEach, describe, expect, it } from "vitest";
import { hasTestDb } from "../db-env";
import { testDb } from "../fixtures/leads";
import { addJob } from "../fixtures/service";
import { TODAY, world } from "./world";
import { daysWorked, jobsForWorker } from "@/features/jobs/reads";

describe.skipIf(!hasTestDb)("worker job reads", () => {
  let w: Awaited<ReturnType<typeof world>>;
  const helper = (jobId: number, workerId: number) =>
    testDb().run("INSERT INTO job_workers (job_id, worker_id, role) VALUES (?,?,'helper')", [jobId, workerId]);
  beforeEach(async () => { w = await world(); });

  it("splits upcoming (assigned, from today) and past (done/cancelled), lead or helper", async () => {
    const later = await addJob({ lead_id: w.leadA, scheduled_date: "2026-12-05", status: "assigned", slot_id: 1, lead_worker_id: w.akram });
    const today = await addJob({ lead_id: w.leadB, scheduled_date: TODAY, status: "assigned", slot_id: 1, lead_worker_id: w.bilal });
    await helper(today, w.akram);
    await addJob({ lead_id: w.leadA, scheduled_date: "2026-11-20", status: "assigned", slot_id: 1, lead_worker_id: w.akram });
    const cancelled = await addJob({ lead_id: w.leadA, scheduled_date: "2026-12-06", status: "cancelled", lead_worker_id: w.akram });
    await addJob({ lead_id: w.leadA, scheduled_date: "2026-12-07", status: "assigned", slot_id: 1, lead_worker_id: w.bilal });
    const old = await addJob({ lead_id: w.leadA, scheduled_date: "2026-11-10", status: "done", slot_id: 1, lead_worker_id: w.akram, done_date: "2026-11-10" });
    const newer = await addJob({ lead_id: w.leadB, scheduled_date: "2026-11-15", status: "cancelled", lead_worker_id: w.akram });
    const asHelper = await addJob({ lead_id: w.leadB, scheduled_date: "2026-11-12", status: "done", slot_id: 1, lead_worker_id: w.bilal, done_date: "2026-11-12" });
    await helper(asHelper, w.akram);
    const r = await jobsForWorker(w.akram, TODAY);
    expect(r.upcoming.map((j) => j.id)).toEqual([today, later]);
    expect(r.past.map((j) => j.id)).toEqual([cancelled, newer, asHelper, old]);
  });

  it("daysWorked counts distinct done dates in the range", async () => {
    await addJob({ lead_id: w.leadA, status: "done", slot_id: 1, lead_worker_id: w.akram, done_date: "2026-11-10" });
    await addJob({ lead_id: w.leadB, status: "done", slot_id: 2, lead_worker_id: w.akram, done_date: "2026-11-10" });
    const h = await addJob({ lead_id: w.leadB, status: "done", slot_id: 1, lead_worker_id: w.bilal, done_date: "2026-11-11" });
    await helper(h, w.akram);
    await addJob({ lead_id: w.leadA, status: "done", slot_id: 1, lead_worker_id: w.akram, done_date: "2026-10-31" });
    await addJob({ lead_id: w.leadA, status: "assigned", slot_id: 1, lead_worker_id: w.akram });
    expect(await daysWorked(w.akram, "2026-11-01", "2026-11-30")).toBe(2);
  });
});
