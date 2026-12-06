import { beforeEach, describe, expect, it } from "vitest";
import { hasTestDb } from "../db-env";
import { testDb } from "../fixtures/leads";
import { addJob } from "../fixtures/service";
import { NOW, TODAY, TUESDAY, admin, crew, events, jobRow, world } from "./world";
import { assignJob, cancelJob, markJobDone, rescheduleJob, unassignJob } from "@/features/jobs/queries";

describe.skipIf(!hasTestDb)("job lifecycle", () => {
  let w: Awaited<ReturnType<typeof world>>;
  let job: number;
  beforeEach(async () => {
    w = await world();
    job = await addJob({ lead_id: w.leadA, scheduled_date: TUESDAY, price: 2500, helpers_needed: 1, source: "booking" });
    const r = await assignJob(admin, { jobId: job, version: 0, date: TUESDAY, startTime: "08:00", durationMinutes: 120, slotId: 1,
      leadWorkerId: w.akram, helperIds: [w.bilal], helpersNeeded: 1 }, NOW);
    if (!r.ok) throw new Error(r.error);
  });

  it("unassign returns the job to backlog, clears workers, keeps the slot", async () => {
    expect(await unassignJob(admin, { jobId: job, version: 1 }, NOW)).toEqual({ ok: true });
    expect(await jobRow(job)).toMatchObject({ status: "backlog", lead_worker_id: null, slot_id: 1, scheduled_date: TUESDAY, version: 2 });
    expect(await crew(job)).toEqual([]);
    expect((await events(job)).at(-1)).toEqual({ kind: "unassigned", detail: { reason: "admin" } });
  });

  it("done refuses a future date and records done_date and done_at", async () => {
    expect(await markJobDone(admin, { jobId: job, version: 1, doneDate: TUESDAY }, NOW))
      .toEqual({ ok: false, error: "Done date can't be in the future" });
    expect(await markJobDone(admin, { jobId: job, version: 1, doneDate: TODAY }, NOW)).toEqual({ ok: true });
    expect(await jobRow(job)).toMatchObject({ status: "done", done_date: TODAY, done_at: NOW.toISOString(), version: 2 });
    expect((await events(job)).at(-1)).toEqual({ kind: "done", detail: { doneDate: TODAY } });
  });

  it("cancel needs a listed reason and a note for Other", async () => {
    expect(await cancelJob(admin, { jobId: job, version: 1, reason: "Other" }, NOW))
      .toEqual({ ok: false, error: "Add a note for Other" });
    expect(await cancelJob(admin, { jobId: job, version: 1, reason: "Bored" }, NOW))
      .toEqual({ ok: false, error: "Pick a reason from the list" });
    expect((await jobRow(job)).status).toBe("assigned");
  });

  it("cancel and rebook creates a new backlog job for the same lead", async () => {
    expect(await cancelJob(admin, { jobId: job, version: 1, reason: "Weather", note: "rain", rebookDate: "2026-12-03" }, NOW))
      .toEqual({ ok: true });
    expect(await jobRow(job)).toMatchObject({ status: "cancelled", cancel_reason: "Weather", cancel_note: "rain" });
    expect(await crew(job)).toHaveLength(2);
    const fresh = await testDb().get("SELECT * FROM jobs WHERE id != ?", [job]);
    expect(fresh).toMatchObject({ lead_id: w.leadA, status: "backlog", scheduled_date: "2026-12-03", slot_id: null,
      start_time: null, duration_minutes: 120, price: 2500, helpers_needed: 1, source: "booking", confirmed_at: NOW.toISOString() });
    const old = await events(job);
    expect(old.slice(-2)).toEqual([{ kind: "cancelled", detail: { reason: "Weather", note: "rain" } },
      { kind: "rebooked", detail: { toJobId: Number(fresh.id) } }]);
    expect(await events(Number(fresh.id))).toEqual([{ kind: "rebooked", detail: { fromJobId: job } }]);
  });

  it("rescheduling an assigned job checks overlap at the new time, excluding itself", async () => {
    const other = await addJob({ lead_id: w.leadB, scheduled_date: "2026-12-02" });
    expect(await assignJob(admin, { jobId: other, version: 0, date: "2026-12-02", startTime: "13:00", durationMinutes: 60, slotId: null,
      leadWorkerId: w.akram, helperIds: [], helpersNeeded: 0 }, NOW)).toEqual({ ok: true });
    const move = (over: Partial<Parameters<typeof rescheduleJob>[1]>) =>
      rescheduleJob(admin, { jobId: job, version: 1, date: "2026-12-02", slotId: null, startTime: "12:30", durationMinutes: 60, ...over }, NOW);
    expect(await move({})).toEqual({ ok: false, error: "Akram is already on a job then" });
    expect(await jobRow(job)).toMatchObject({ scheduled_date: TUESDAY, start_time: "08:00", version: 1 });
    // An assigned job that somehow has no time still can't be saved without one.
    await testDb().run("UPDATE jobs SET start_time = NULL WHERE id = ?", [job]);
    expect(await move({ startTime: undefined })).toEqual({ ok: false, error: "Pick a start time" });
    await testDb().run("UPDATE jobs SET start_time = '08:00' WHERE id = ?", [job]);
    // Overlapping its own old time on the same day is fine.
    expect(await move({ date: TUESDAY, startTime: "09:00", slotId: 1 })).toEqual({ ok: true });
    expect(await jobRow(job)).toMatchObject({ scheduled_date: TUESDAY, start_time: "09:00", duration_minutes: 60, slot_id: 1, version: 2 });
    expect((await events(job)).at(-1)).toEqual({ kind: "rescheduled", detail: {
      from: { date: TUESDAY, slotId: 1, startTime: "08:00", durationMinutes: 120 },
      to: { date: TUESDAY, slotId: 1, startTime: "09:00", durationMinutes: 60 } } });
    expect(await move({ version: 2, startTime: "12:00" })).toEqual({ ok: true });
  });

  it("rescheduling onto a switched-off slot is refused, backlog or assigned", async () => {
    const waiting = await addJob({ lead_id: w.leadB, scheduled_date: TUESDAY });
    await testDb().run("UPDATE slots SET active = 0 WHERE id = 2");
    const off = { ok: false, error: "That slot is switched off" };
    expect(await rescheduleJob(admin, { jobId: waiting, version: 0, date: "2026-12-02", slotId: 2 }, NOW)).toEqual(off);
    expect(await rescheduleJob(admin, { jobId: job, version: 1, date: "2026-12-02", slotId: 2, startTime: "13:00" }, NOW)).toEqual(off);
    expect(await jobRow(waiting)).toMatchObject({ scheduled_date: TUESDAY, slot_id: null, version: 0 });
    expect(await rescheduleJob(admin, { jobId: waiting, version: 0, date: "2026-12-02", slotId: 1 }, NOW)).toEqual({ ok: true });
    expect(await rescheduleJob(admin, { jobId: waiting, version: 1, date: "2026-12-03", slotId: null }, NOW)).toEqual({ ok: true });
    expect(await jobRow(waiting)).toMatchObject({ status: "backlog", start_time: null });
  });

  it("rescheduling without a time keeps the job's time and duration", async () => {
    expect(await rescheduleJob(admin, { jobId: job, version: 1, date: "2026-12-02", slotId: 1 }, NOW)).toEqual({ ok: true });
    expect(await jobRow(job)).toMatchObject({ scheduled_date: "2026-12-02", start_time: "08:00", duration_minutes: 120, status: "assigned" });
    const waiting = await addJob({ lead_id: w.leadB, scheduled_date: TUESDAY, start_time: "10:15", duration_minutes: 45 });
    expect(await rescheduleJob(admin, { jobId: waiting, version: 0, date: "2026-12-03", slotId: null }, NOW)).toEqual({ ok: true });
    expect(await jobRow(waiting)).toMatchObject({ scheduled_date: "2026-12-03", start_time: "10:15", duration_minutes: 45 });
  });
});
