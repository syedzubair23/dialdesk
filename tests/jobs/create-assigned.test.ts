import { beforeEach, describe, expect, it } from "vitest";
import { hasTestDb } from "../db-env";
import { testDb } from "../fixtures/leads";
import { addJob } from "../fixtures/service";
import { NOW, TUESDAY, admin, crew, events, jobRow, world } from "./world";
import { createAssignedJob } from "@/features/jobs/queries";

describe.skipIf(!hasTestDb)("createAssignedJob", () => {
  let w: Awaited<ReturnType<typeof world>>;
  beforeEach(async () => { w = await world(); });
  const create = (over: Partial<Parameters<typeof createAssignedJob>[1]> = {}) =>
    createAssignedJob(admin, { leadId: w.leadA, date: TUESDAY, startTime: "10:00", durationMinutes: 120, slotId: null,
      leadWorkerId: w.akram, helperIds: [w.bilal], helpersNeeded: 1, price: 4000, ...over }, NOW);
  const jobCount = async () => Number((await testDb().get("SELECT COUNT(*) AS n FROM jobs")).n);

  it("writes the job, its crew and created + assigned events in one go", async () => {
    const r = await create();
    if (!r.ok) throw new Error(r.error);
    expect(await jobRow(r.id)).toMatchObject({ lead_id: w.leadA, scheduled_date: TUESDAY, start_time: "10:00", duration_minutes: 120,
      slot_id: null, status: "assigned", lead_worker_id: w.akram, helpers_needed: 1, price: 4000, source: "manual",
      created_by: "admin1", version: 0 });
    expect(await crew(r.id)).toEqual([{ worker: w.bilal, role: "helper" }, { worker: w.akram, role: "lead" }]);
    expect(await events(r.id)).toEqual([
      { kind: "created", detail: { source: "manual" } },
      { kind: "assigned", detail: { slotId: null, date: TUESDAY, startTime: "10:00", durationMinutes: 120,
        leadWorkerId: w.akram, helperIds: [w.bilal] } },
    ]);
  });

  it("refuses a DNC lead and a lead with an open job", async () => {
    await testDb().run("UPDATE leads SET dnc = 1 WHERE id = ?", [w.leadA]);
    expect(await create()).toEqual({ ok: false, error: "This customer is do-not-call" });
    await addJob({ lead_id: w.leadB, scheduled_date: TUESDAY });
    expect(await create({ leadId: w.leadB })).toEqual({ ok: false, error: "This customer already has an open job" });
    expect(await jobCount()).toBe(1);
  });

  it("refuses a past date and a past time today", async () => {
    expect(await create({ date: "2026-11-29" })).toEqual({ ok: false, error: "Pick today or a later date" });
    expect(await create({ date: "2026-11-30", startTime: "09:00" })).toEqual({ ok: false, error: "Pick a time from now on" });
    expect(await jobCount()).toBe(0);
  });

  it("refuses a crew that overlaps another job, writing nothing", async () => {
    const busy = await addJob({ lead_id: w.leadB, scheduled_date: TUESDAY, status: "assigned", start_time: "11:00",
      duration_minutes: 60, lead_worker_id: w.bilal });
    await testDb().run("INSERT INTO job_workers (job_id, worker_id, role) VALUES (?, ?, 'lead')", [busy, w.bilal]);
    expect(await create()).toEqual({ ok: false, error: "Bilal is already on a job then" });
    expect(await jobCount()).toBe(1);
    expect(Number((await testDb().get("SELECT COUNT(*) AS n FROM job_events")).n)).toBe(0);
  });

  it("concurrent creates for the same worker and time: exactly one succeeds", async () => {
    const results = await Promise.all([create({ helperIds: [] }), create({ leadId: w.leadB, startTime: "11:00", helperIds: [] })]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.filter((r) => !r.ok)).toEqual([{ ok: false, error: "Akram is already on a job then" }]);
    expect(await jobCount()).toBe(1);
    expect(Number((await testDb().get("SELECT COUNT(*) AS n FROM job_events")).n)).toBe(2);
  });
});
