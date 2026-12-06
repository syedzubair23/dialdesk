import { beforeEach, describe, expect, it } from "vitest";
import { hasTestDb } from "../db-env";
import { testDb } from "../fixtures/leads";
import { addJob } from "../fixtures/service";
import { NOW, STALE, SUNDAY, TUESDAY, admin, crew, events, jobRow, world } from "./world";
import { assignJob, createJob } from "@/features/jobs/queries";

describe.skipIf(!hasTestDb)("createJob", () => {
  let w: Awaited<ReturnType<typeof world>>;
  beforeEach(async () => { w = await world(); });

  it("creates an untimed backlog job with a created event", async () => {
    const r = await createJob(admin, { leadId: w.leadA, date: TUESDAY, slotId: 1, source: "booking", price: 3000 }, NOW);
    if (!r.ok) throw new Error(r.error);
    expect(await jobRow(r.id)).toMatchObject({ lead_id: w.leadA, scheduled_date: TUESDAY, slot_id: 1, status: "backlog",
      price: 3000, source: "booking", created_by: "admin1", confirmed_at: NOW.toISOString(), start_time: null });
    expect(await events(r.id)).toEqual([{ kind: "created", detail: { source: "booking" } }]);
  });

  it("keeps a preferred start time and duration when given", async () => {
    const r = await createJob(admin, { leadId: w.leadA, date: TUESDAY, startTime: "10:15", durationMinutes: 60, source: "manual" }, NOW);
    if (!r.ok) throw new Error(r.error);
    expect(await jobRow(r.id)).toMatchObject({ status: "backlog", start_time: "10:15", duration_minutes: 60 });
  });

  it("takes the default duration from settings when none is given", async () => {
    await testDb().run("INSERT INTO settings (key, value) VALUES ('defaultDurationMinutes', '120')");
    const r = await createJob(admin, { leadId: w.leadA, date: TUESDAY, source: "manual" }, NOW);
    if (!r.ok) throw new Error(r.error);
    expect(await jobRow(r.id)).toMatchObject({ duration_minutes: 120 });
  });

  it("refuses a DNC lead, a lead with an open job, and a past date", async () => {
    await testDb().run("UPDATE leads SET dnc = 1 WHERE id = ?", [w.leadA]);
    expect(await createJob(admin, { leadId: w.leadA, date: TUESDAY, source: "manual" }, NOW))
      .toEqual({ ok: false, error: "This customer is do-not-call" });
    await addJob({ lead_id: w.leadB, status: "assigned" });
    expect(await createJob(admin, { leadId: w.leadB, date: TUESDAY, source: "manual" }, NOW))
      .toEqual({ ok: false, error: "This customer already has an open job" });
    await testDb().run("UPDATE leads SET dnc = 0 WHERE id = ?", [w.leadA]);
    expect(await createJob(admin, { leadId: w.leadA, date: "2026-11-29", source: "manual" }, NOW))
      .toEqual({ ok: false, error: "Pick today or a later date" });
    expect((await testDb().get("SELECT COUNT(*) AS n FROM jobs")).n).toBe(1);
  });
});

describe.skipIf(!hasTestDb)("assignJob", () => {
  let w: Awaited<ReturnType<typeof world>>;
  let job: number;
  let other: number;
  beforeEach(async () => {
    w = await world();
    job = await addJob({ lead_id: w.leadA, scheduled_date: TUESDAY });
    other = await addJob({ lead_id: w.leadB, scheduled_date: TUESDAY });
  });
  const assign = (over: Partial<Parameters<typeof assignJob>[1]> = {}) =>
    assignJob(admin, { jobId: job, version: 0, date: TUESDAY, startTime: "08:00", durationMinutes: 90, slotId: null,
      leadWorkerId: w.akram, helperIds: [w.bilal], helpersNeeded: 2, ...over }, NOW);

  it("writes the time, crew and an assigned event", async () => {
    expect(await assign({ slotId: 1 })).toEqual({ ok: true });
    expect(await jobRow(job)).toMatchObject({ status: "assigned", slot_id: 1, start_time: "08:00", duration_minutes: 90,
      lead_worker_id: w.akram, helpers_needed: 2, version: 1 });
    expect(await crew(job)).toEqual([{ worker: w.bilal, role: "helper" }, { worker: w.akram, role: "lead" }]);
    expect(await events(job)).toEqual([{ kind: "assigned", detail: { slotId: 1, date: TUESDAY, startTime: "08:00",
      durationMinutes: 90, leadWorkerId: w.akram, helperIds: [w.bilal] } }]);
  });

  it("freeGuard allows back-to-back", async () => {
    expect(await assign({ helperIds: [] })).toEqual({ ok: true });
    expect(await assign({ jobId: other, startTime: "09:30", helperIds: [] })).toEqual({ ok: true });
  });

  it("refuses an overlapping time for the same worker, by name", async () => {
    await testDb().run("UPDATE workers SET name = 'Akram Khan' WHERE id = ?", [w.akram]);
    expect(await assign({ helperIds: [] })).toEqual({ ok: true });
    expect(await assign({ jobId: other, startTime: "09:15", helperIds: [] }))
      .toEqual({ ok: false, error: "Akram Khan is already on a job then" });
    expect(await crew(other)).toEqual([]);
  });

  it("a helper's time counts: helper on 09:00–10:30 can't lead 10:00–11:00", async () => {
    expect(await assign({ startTime: "09:00", leadWorkerId: w.akram, helperIds: [w.kashif] })).toEqual({ ok: true });
    expect(await assign({ jobId: other, startTime: "10:00", durationMinutes: 60, leadWorkerId: w.kashif, helperIds: [] }))
      .toEqual({ ok: false, error: "Kashif is already on a job then" });
  });

  it("concurrent assigns to overlapping times: exactly one succeeds", async () => {
    const results = await Promise.all([assign({ helperIds: [] }), assign({ jobId: other, startTime: "08:45", helperIds: [] })]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.filter((r) => !r.ok)).toEqual([{ ok: false, error: "Akram is already on a job then" }]);
    expect((await testDb().get("SELECT COUNT(*) AS n FROM job_workers WHERE worker_id = ?", [w.akram])).n).toBe(1);
  });

  it("refuses an off day unless allowOffDay, and logs the override", async () => {
    expect(await assign({ date: SUNDAY })).toEqual({ ok: false, error: "Akram isn't working then. Tick 'Assign anyway' to override." });
    expect(await assign({ date: SUNDAY, allowOffDay: true })).toEqual({ ok: true });
    expect((await events(job))[0].detail).toMatchObject({ date: SUNDAY, offDay: true });
  });

  it("keeps a windowed job inside its slot, and refuses a switched-off window", async () => {
    expect(await assign({ slotId: 1, startTime: "11:00" }))
      .toEqual({ ok: false, error: "This job must stay within Morning (08:00–12:00). Open it to change the time window." });
    await testDb().run("UPDATE slots SET active = 0 WHERE id = 2");
    expect(await assign({ slotId: 2, startTime: "13:00" })).toEqual({ ok: false, error: "That slot is switched off" });
  });

  it("refuses a time already past today (Karachi clock)", async () => {
    expect(await assign({ date: "2026-11-30", startTime: "09:45" })).toEqual({ ok: false, error: "Pick a time from now on" });
  });

  it("refuses a stale version and a cancelled job", async () => {
    expect(await assign({ version: 3 })).toEqual({ ok: false, error: STALE });
    await testDb().run("UPDATE jobs SET status = 'cancelled' WHERE id = ?", [job]);
    expect(await assign()).toEqual({ ok: false, error: "This job is cancelled and can't be changed that way" });
    expect(await crew(job)).toEqual([]);
  });
});
