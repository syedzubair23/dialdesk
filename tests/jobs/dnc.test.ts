import { beforeEach, describe, expect, it, vi } from "vitest";
import { hasTestDb } from "../db-env";
import { testDb } from "../fixtures/leads";
import { addJob, addPlan } from "../fixtures/service";
import { NOW, TUESDAY, admin, world } from "./world";
import { recordOutcome } from "@/features/calls/queries";
import { DNC_OPEN_WHERE, dncWithOpenJobs } from "@/features/jobs/reads";
import { assignJob, createJob, markJobDone, rescheduleJob } from "@/features/jobs/queries";
import { savePlan } from "@/features/plans/save";

describe.skipIf(!hasTestDb)("do-not-call customers with jobs", () => {
  let w: Awaited<ReturnType<typeof world>>;
  beforeEach(async () => { w = await world(); });

  it("recordOutcome dnc leaves the open job, and it is listed soonest first", async () => {
    await testDb().run("UPDATE leads SET owner_id = 'u1' WHERE id IN (?, ?)", [w.leadA, w.leadB]);
    const later = await addJob({ lead_id: w.leadA, scheduled_date: "2026-12-05", status: "assigned", slot_id: 1 });
    const sooner = await addJob({ lead_id: w.leadB, scheduled_date: TUESDAY });
    expect(await dncWithOpenJobs()).toEqual([]);
    const caller = { id: "u1", name: "C", email: "c@x.pk", role: "caller" as const };
    for (const id of [w.leadA, w.leadB]) expect(await recordOutcome(caller, { leadId: id, version: 0, outcome: "dnc" }, NOW)).toEqual({ ok: true });
    const list = await dncWithOpenJobs();
    expect(list.map((j) => j.id)).toEqual([sooner, later]);
    expect(list[0]).toMatchObject({ lead_name: "Owner b", status: "backlog" });
    expect(await testDb().all("SELECT status FROM jobs ORDER BY id")).toEqual([{ status: "assigned" }, { status: "backlog" }]);
  });

  it("leaves out done and cancelled jobs and customers who may be called", async () => {
    await addJob({ lead_id: w.leadA, status: "done" });
    await addJob({ lead_id: w.leadA, status: "cancelled" });
    await addJob({ lead_id: w.leadB });
    await testDb().run("UPDATE leads SET dnc = 1 WHERE id = ?", [w.leadA]);
    expect(await dncWithOpenJobs()).toEqual([]);
  });

  it("done keeps plan dates moving but books no next job", async () => {
    await addPlan({ lead_id: w.leadA, kind: "fixed", interval_days: 90, price: 3000 });
    const job = await addJob({ lead_id: w.leadA, scheduled_date: "2026-11-28", status: "assigned" });
    await testDb().run("UPDATE leads SET dnc = 1 WHERE id = ?", [w.leadA]);
    expect(await markJobDone(admin, { jobId: job, version: 0, doneDate: "2026-11-28" }, NOW)).toEqual({ ok: true });
    expect(await testDb().get("SELECT last_service_date, next_due_date FROM service_plans WHERE lead_id = ?", [w.leadA]))
      .toEqual({ last_service_date: "2026-11-28", next_due_date: "2027-02-26" });
    expect(await testDb().get("SELECT COUNT(*) AS n FROM jobs WHERE id != ?", [job])).toEqual({ n: 0 });
  });

  it("createJob and savePlan refuse a do-not-call customer", async () => {
    await testDb().run("UPDATE leads SET dnc = 1 WHERE id = ?", [w.leadA]);
    const error = "This customer is do-not-call";
    expect(await createJob(admin, { leadId: w.leadA, date: TUESDAY, source: "manual" }, NOW)).toEqual({ ok: false, error });
    expect(await savePlan(admin, { leadId: w.leadA, leadVersion: 0, kind: "flexible", intervalDays: 90, lastServiceDate: "2026-11-01" }, NOW))
      .toEqual({ ok: false, error });
  });
});

describe.skipIf(!hasTestDb)("dncWithOpenJobs query plan", () => {
  it("starts from the jobs status index and reaches leads by primary key", async () => {
    const rows = await testDb().all(`EXPLAIN QUERY PLAN SELECT j.id FROM jobs j JOIN leads l ON l.id = j.lead_id WHERE ${DNC_OPEN_WHERE}`);
    const plan = rows.map((r) => String(r.detail)).join(" | ");
    expect(plan).not.toMatch(/\bSCAN (leads|l|jobs|j)\b/);
    expect(plan).toMatch(/ix_jobs_status/);
  });
});

describe.skipIf(!hasTestDb)("a do-not-call customer's job gets no crew", () => {
  let w: Awaited<ReturnType<typeof world>>;
  beforeEach(async () => { w = await world(); });

  it("refuses to assign or reschedule a do-not-call customer's job, writing nothing", async () => {
    const backlog = await addJob({ lead_id: w.leadA, scheduled_date: "2026-12-05" });
    await testDb().run("UPDATE leads SET dnc = 1 WHERE id = ?", [w.leadA]);
    const crew = { jobId: backlog, version: 0, date: "2026-12-05", startTime: "10:00", durationMinutes: 90, slotId: null,
      leadWorkerId: w.akram, helperIds: [], helpersNeeded: 0 };
    expect(await assignJob(admin, crew, NOW)).toEqual({ ok: false, error: "This customer is do-not-call. Cancel the job instead." });
    expect(await rescheduleJob(admin, { jobId: backlog, version: 0, date: "2026-12-06", slotId: null }, NOW))
      .toEqual({ ok: false, error: "This customer is do-not-call. Cancel the job instead." });
    expect(await testDb().get("SELECT status, version, scheduled_date FROM jobs WHERE id = ?", [backlog]))
      .toEqual({ status: "backlog", version: 0, scheduled_date: "2026-12-05" });
    expect(Number((await testDb().get("SELECT COUNT(*) AS n FROM job_workers WHERE job_id = ?", [backlog])).n)).toBe(0);
  });

  it("an assign that races a do-not-call change is refused by the write itself", async () => {
    const backlog = await addJob({ lead_id: w.leadB, scheduled_date: "2026-12-05" });
    const crew = { jobId: backlog, version: 0, date: "2026-12-05", startTime: "10:00", durationMinutes: 90, slotId: null,
      leadWorkerId: w.akram, helperIds: [], helpersNeeded: 0 };
    const { db } = await import("@/lib/db");
    const real = db().batch.bind(db());
    const spy = vi.spyOn(db(), "batch").mockImplementationOnce(async (stmts, mode) => {
      await testDb().run("UPDATE leads SET dnc = 1 WHERE id = ?", [w.leadB]);
      return real(stmts, mode);
    });
    expect((await assignJob(admin, crew, NOW)).ok).toBe(false);
    expect(await testDb().get("SELECT status FROM jobs WHERE id = ?", [backlog])).toEqual({ status: "backlog" });
    spy.mockRestore();
  });
});
