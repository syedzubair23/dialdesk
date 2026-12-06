import { beforeEach, describe, expect, it } from "vitest";
import { hasTestDb } from "../db-env";
import { resetLeads, testDb } from "../fixtures/leads";
import { addJob, addPayment, addPlan, resetService } from "../fixtures/service";
import { events, jobRow } from "../jobs/world";
import { cancelJob, markJobDone, undoJobDone } from "@/features/jobs/queries";
import { getPlan, snoozePlan } from "@/features/plans/queries";

const T1 = new Date("2026-11-30T05:00:00Z");
const T2 = new Date("2026-11-30T06:00:00Z");
const T3 = new Date("2026-11-30T07:00:00Z");
const T4 = new Date("2026-11-30T08:00:00Z");
const DONE = "2026-11-28";
const STALE = "This changed. Reload to see the latest.";
const admin = { id: "admin1", name: "A", email: "a@x.pk", role: "admin" as const };
const PREV = { last_service_date: "2026-08-30", next_due_date: "2026-11-28", snoozed_until: "2026-12-05" };

describe.skipIf(!hasTestDb)("undo done and stale writes keep the plan honest", () => {
  let lead: number;
  let job: number;
  const otherJobs = async () => testDb().all("SELECT * FROM jobs WHERE id != ? ORDER BY id", [job]);
  const done = (version: number, at = T1) => markJobDone(admin, { jobId: job, version, doneDate: DONE }, at);
  const undo = (version: number, at = T2) => undoJobDone(admin, { jobId: job, version }, at);
  beforeEach(async () => {
    lead = (await resetLeads([{ key: "a" }])).a;
    await resetService();
    job = await addJob({ lead_id: lead, scheduled_date: DONE, status: "assigned" });
    await addPlan({ lead_id: lead, kind: "fixed", interval_days: 90, price: 3000, ...PREV });
  });

  it("undo an older Done after the next job is done leaves the plan", async () => {
    await done(0);
    const [next] = await otherJobs();
    await testDb().run("UPDATE jobs SET status = 'assigned', scheduled_date = '2026-11-29' WHERE id = ?", [next.id]);
    expect(await markJobDone(admin, { jobId: Number(next.id), version: 0, doneDate: "2026-11-29" }, T2)).toEqual({ ok: true });
    const after = await getPlan(lead);
    expect(await undo(1, T3)).toEqual({ ok: true, keptNextJob: true, planKept: true });
    expect(await getPlan(lead)).toEqual(after);
    expect(await jobRow(job)).toMatchObject({ status: "assigned", done_date: null });
    expect((await events(job)).at(-1)?.detail).toEqual({ restoredPlan: false, removedNextJob: false });
  });

  it("undo after a snooze leaves the plan but still removes the untouched next job", async () => {
    await done(0);
    expect(await snoozePlan(admin, { leadId: lead, planVersion: 1, until: "2026-12-20" }, T2)).toEqual({ ok: true });
    expect(await undo(1, T3)).toEqual({ ok: true, planKept: true });
    expect(await getPlan(lead)).toMatchObject({ last_service_date: DONE, next_due_date: "2027-02-26", snoozed_until: "2026-12-20", version: 2 });
    expect(await otherJobs()).toHaveLength(0);
    expect((await events(job)).at(-1)?.detail).toEqual({ restoredPlan: false, removedNextJob: true });
  });

  it("undo keeps an untouched next job that already has a payment", async () => {
    await done(0);
    const [next] = await otherJobs();
    await addPayment({ lead_id: lead, job_id: Number(next.id), amount: 1000 });
    expect(await undo(1)).toEqual({ ok: true, keptNextJob: true });
    expect(await otherJobs()).toHaveLength(1);
    expect(await testDb().get("SELECT COUNT(*) AS n FROM payments WHERE job_id = ?", [next.id])).toEqual({ n: 1 });
    expect((await events(job)).at(-1)?.detail).toEqual({ restoredPlan: true, removedNextJob: false });
  });

  it("done, undo, done, undo ends with the original plan and no next job", async () => {
    expect(await done(0)).toEqual({ ok: true });
    expect(await undo(1)).toEqual({ ok: true });
    expect(await done(2, T3)).toEqual({ ok: true });
    expect(await otherJobs()).toHaveLength(1);
    expect(await undo(3, T4)).toEqual({ ok: true });
    expect(await getPlan(lead)).toMatchObject({ ...PREV, version: 4 });
    expect(await otherJobs()).toHaveLength(0);
    expect((await events(job)).map((e) => e.kind)).toEqual(["done", "undo_done", "done", "undo_done"]);
  });

  it("stale done and cancel leave the plan, jobs and events untouched", async () => {
    expect(await done(5)).toEqual({ ok: false, error: STALE });
    expect(await cancelJob(admin, { jobId: job, version: 5, reason: "Weather" }, T1)).toEqual({ ok: false, error: STALE });
    expect(await getPlan(lead)).toMatchObject({ ...PREV, version: 0 });
    expect(await otherJobs()).toHaveLength(0);
    expect(await events(job)).toEqual([]);
  });

  it("cancel without rebook leaves the plan alone while the lead has another open job", async () => {
    await addJob({ lead_id: lead, scheduled_date: "2026-12-10" });
    expect(await cancelJob(admin, { jobId: job, version: 0, reason: "Weather" }, T1)).toEqual({ ok: true });
    expect(await getPlan(lead)).toMatchObject({ ...PREV, version: 0 });
  });
});
