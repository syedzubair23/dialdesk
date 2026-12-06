import { beforeEach, describe, expect, it } from "vitest";
import { hasTestDb } from "../db-env";
import { resetLeads, testDb } from "../fixtures/leads";
import { addJob, addPlan, resetService } from "../fixtures/service";
import { events, jobRow } from "../jobs/world";
import { cancelJob, markJobDone, undoJobDone } from "@/features/jobs/queries";
import { getPlan } from "@/features/plans/queries";

// Recorded on Monday 2026-11-30 (Karachi) for a wash done on 2026-11-28.
const NOW = new Date("2026-11-30T05:00:00Z");
const LATER = new Date("2026-11-30T06:00:00Z");
const DONE = "2026-11-28";
const admin = { id: "admin1", name: "A", email: "a@x.pk", role: "admin" as const };
const PREV = { last_service_date: "2026-08-30", next_due_date: "2026-11-28", snoozed_until: "2026-12-05" };

describe.skipIf(!hasTestDb)("jobs drive repeat plans", () => {
  let lead: number;
  let job: number;
  const otherJobs = async () => testDb().all("SELECT * FROM jobs WHERE id != ? ORDER BY id", [job]);
  const done = () => markJobDone(admin, { jobId: job, version: 0, doneDate: DONE }, NOW);
  const plan = (kind: string, extra = {}) => addPlan({ lead_id: lead, kind, interval_days: 90, price: 3000, ...PREV, ...extra });
  beforeEach(async () => {
    lead = (await resetLeads([{ key: "a" }])).a;
    await resetService();
    job = await addJob({ lead_id: lead, scheduled_date: DONE, status: "assigned", price: 2500 });
  });

  it("done on a fixed plan moves the plan dates and books the next wash", async () => {
    await plan("fixed");
    expect(await done()).toEqual({ ok: true });
    expect(await getPlan(lead)).toMatchObject({ last_service_date: DONE, next_due_date: "2027-02-26", snoozed_until: null, version: 1 });
    const [next] = await otherJobs();
    expect(next).toMatchObject({ lead_id: lead, scheduled_date: "2027-02-26", status: "backlog", source: "plan",
      confirmed_at: null, price: 3000, created_by: "admin1", version: 0 });
    expect(await events(Number(next.id))).toEqual([{ kind: "created", detail: { source: "plan" } }]);
    expect((await events(job)).at(-1)).toEqual({ kind: "done", detail: { doneDate: DONE, prevLastService: PREV.last_service_date,
      prevNextDue: PREV.next_due_date, prevSnoozed: PREV.snoozed_until, nextJobId: Number(next.id) } });
  });

  it("done on a flexible plan only moves the dates", async () => {
    await plan("flexible");
    expect(await done()).toEqual({ ok: true });
    expect(await getPlan(lead)).toMatchObject({ last_service_date: DONE, next_due_date: "2027-02-26", snoozed_until: null });
    expect(await otherJobs()).toHaveLength(0);
    expect((await events(job)).at(-1)?.detail).toMatchObject({ nextJobId: null });
  });

  it("no next job while another job is open, or for a do-not-call lead; dates still move", async () => {
    await plan("fixed");
    await addJob({ lead_id: lead, status: "backlog" });
    expect(await done()).toEqual({ ok: true });
    expect(await otherJobs()).toHaveLength(1);
    await testDb().run("DELETE FROM jobs WHERE id != ?", [job]);
    await testDb().run("UPDATE jobs SET status = 'assigned', version = 0 WHERE id = ?", [job]);
    await testDb().run("UPDATE leads SET dnc = 1 WHERE id = ?", [lead]);
    expect(await done()).toEqual({ ok: true });
    expect(await otherJobs()).toHaveLength(0);
    expect((await getPlan(lead))?.next_due_date).toBe("2027-02-26");
  });

  it("done without a plan changes nothing else, and done twice is refused", async () => {
    expect(await done()).toEqual({ ok: true });
    expect((await events(job)).at(-1)).toEqual({ kind: "done", detail: { doneDate: DONE } });
    expect(await markJobDone(admin, { jobId: job, version: 1, doneDate: DONE }, LATER))
      .toEqual({ ok: false, error: "This job is done and can't be changed that way" });
    expect(await undoJobDone(admin, { jobId: job, version: 1 }, LATER)).toEqual({ ok: true });
    expect((await events(job)).at(-1)).toEqual({ kind: "undo_done", detail: { restoredPlan: false, removedNextJob: false } });
  });

  it("undo restores the exact previous plan dates and removes the untouched next job", async () => {
    await plan("fixed");
    await done();
    const [next] = await otherJobs();
    expect(await undoJobDone(admin, { jobId: job, version: 1 }, LATER)).toEqual({ ok: true });
    expect(await jobRow(job)).toMatchObject({ status: "assigned", done_date: null, done_at: null, version: 2 });
    expect(await getPlan(lead)).toMatchObject({ ...PREV, version: 2 });
    expect(await otherJobs()).toHaveLength(0);
    expect(await events(Number(next.id))).toEqual([]);
    expect((await events(job)).at(-1)).toEqual({ kind: "undo_done", detail: { restoredPlan: true, removedNextJob: true } });
    expect(await undoJobDone(admin, { jobId: job, version: 2 }, LATER))
      .toEqual({ ok: false, error: "This job is assigned and can't be changed that way" });
  });

  it("undo after the next job was assigned keeps it and says so", async () => {
    await plan("fixed");
    await done();
    const [next] = await otherJobs();
    await testDb().run("UPDATE jobs SET status = 'assigned', version = 1 WHERE id = ?", [next.id]);
    expect(await undoJobDone(admin, { jobId: job, version: 1 }, LATER)).toEqual({ ok: true, keptNextJob: true });
    expect(await getPlan(lead)).toMatchObject(PREV);
    expect(await otherJobs()).toHaveLength(1);
    expect((await events(job)).at(-1)?.detail).toEqual({ restoredPlan: true, removedNextJob: false });
  });

  it("cancel without rebook makes the plan due today; with rebook leaves it alone", async () => {
    await plan("flexible");
    expect(await cancelJob(admin, { jobId: job, version: 0, reason: "Weather", rebookDate: "2026-12-03" }, NOW)).toEqual({ ok: true });
    expect(await getPlan(lead)).toMatchObject({ ...PREV, version: 0 });
    const [rebooked] = await otherJobs();
    expect(await cancelJob(admin, { jobId: Number(rebooked.id), version: 0, reason: "Weather" }, NOW)).toEqual({ ok: true });
    expect(await getPlan(lead)).toMatchObject({ next_due_date: "2026-11-30", snoozed_until: null, last_service_date: PREV.last_service_date, version: 1 });
  });
});
