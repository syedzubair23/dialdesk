import { beforeEach, describe, expect, it } from "vitest";
import { hasTestDb } from "../db-env";
import { testDb } from "../fixtures/leads";
import { addJob } from "../fixtures/service";
import { NOW, TODAY, TUESDAY, admin, world } from "./world";
import { assignJob } from "@/features/jobs/queries";
import { jobEvents } from "@/features/jobs/events";
import { backlog, busyWorkers, getJob, jobsForDay, jobsForLead, jobsForWeek, needsConfirming } from "@/features/jobs/reads";

describe.skipIf(!hasTestDb)("job reads", () => {
  let w: Awaited<ReturnType<typeof world>>;
  beforeEach(async () => { w = await world(); });

  it("jobsForDay excludes cancelled, orders by slot, and carries lead details and helpers", async () => {
    await testDb().run("UPDATE leads SET site_location = 'Plot 4, DHA' WHERE id = ?", [w.leadA]);
    const backlogged = await addJob({ lead_id: w.leadB, scheduled_date: TUESDAY });
    const assigned = await addJob({ lead_id: w.leadA, scheduled_date: TUESDAY });
    await assignJob(admin, { jobId: assigned, version: 0, date: TUESDAY, startTime: "13:00", durationMinutes: 90, slotId: 2,
      leadWorkerId: w.akram, helperIds: [w.bilal, w.kashif], helpersNeeded: 2 }, NOW);
    await addJob({ lead_id: w.leadB, scheduled_date: TUESDAY, status: "cancelled" });
    const day = await jobsForDay(TUESDAY);
    expect(day.map((j) => j.id)).toEqual([assigned, backlogged]);
    expect(day[0]).toMatchObject({ lead_name: "Owner a", lead_phones: ["0300-0000001"], lead_address: "Plot 4, DHA",
      lead_size: 10, lead_worker_id: w.akram, slot_id: 2 });
    expect(day[0].helper_ids.sort()).toEqual([w.bilal, w.kashif].sort());
    expect(day[1].helper_ids).toEqual([]);
  });

  it("needsConfirming lists past assigned jobs only", async () => {
    const late = await addJob({ lead_id: w.leadA, scheduled_date: "2026-11-29", status: "assigned", slot_id: 1 });
    await addJob({ lead_id: w.leadB, scheduled_date: "2026-11-29", status: "done", slot_id: 1 });
    await addJob({ lead_id: w.leadB, scheduled_date: TODAY, status: "assigned", slot_id: 1 });
    expect((await needsConfirming(TODAY)).map((j) => j.id)).toEqual([late]);
  });

  it("jobsForWeek covers Monday to Sunday, by date then start time, with times", async () => {
    await addJob({ lead_id: w.leadA, scheduled_date: "2026-11-29" });
    const sun = await addJob({ lead_id: w.leadB, scheduled_date: "2026-12-06" });
    const monLate = await addJob({ lead_id: w.leadA, scheduled_date: "2026-11-30", status: "assigned", start_time: "14:00", duration_minutes: 60 });
    const monEarly = await addJob({ lead_id: w.leadA, scheduled_date: "2026-11-30", status: "assigned", start_time: "08:30" });
    await addJob({ lead_id: w.leadB, scheduled_date: "2026-12-07" });
    await addJob({ lead_id: w.leadB, scheduled_date: "2026-12-02", status: "cancelled" });
    const week = await jobsForWeek("2026-11-30");
    expect(week.map((j) => j.id)).toEqual([monEarly, monLate, sun]);
    expect(week[1]).toMatchObject({ start_time: "14:00", duration_minutes: 60 });
    expect(week[2]).toMatchObject({ start_time: null, duration_minutes: 90 });
  });

  it("backlog, jobsForLead, getJob, busyWorkers and jobEvents", async () => {
    const older = await addJob({ lead_id: w.leadA, scheduled_date: "2026-11-20", status: "cancelled" });
    const later = await addJob({ lead_id: w.leadA, scheduled_date: "2026-12-05" });
    const sooner = await addJob({ lead_id: w.leadB, scheduled_date: TUESDAY });
    expect((await backlog()).map((j) => j.id)).toEqual([sooner, later]);
    expect((await jobsForLead(w.leadA)).map((j) => j.id)).toEqual([later, older]);
    expect(await getJob(999999)).toBeNull();
    expect((await backlog())[0]).toMatchObject({ start_time: null, duration_minutes: 90 });
    await assignJob(admin, { jobId: sooner, version: 0, date: TUESDAY, startTime: "08:00", durationMinutes: 90, slotId: null,
      leadWorkerId: w.akram, helperIds: [w.bilal], helpersNeeded: 1 }, NOW);
    expect([...(await busyWorkers(TUESDAY, "09:00", 60))].sort()).toEqual([w.akram, w.bilal].sort());
    expect([...(await busyWorkers(TUESDAY, "07:00", 75))].sort()).toEqual([w.akram, w.bilal].sort());
    expect((await busyWorkers(TUESDAY, "09:00", 60, sooner)).size).toBe(0);
    expect((await busyWorkers(TUESDAY, "09:30", 60)).size).toBe(0); // touching jobs don't overlap
    expect((await busyWorkers(TUESDAY, "07:00", 60)).size).toBe(0);
    expect((await busyWorkers("2026-12-02", "08:00", 90)).size).toBe(0);
    const ev = await jobEvents(sooner);
    expect(ev).toHaveLength(1);
    expect(ev[0]).toMatchObject({ kind: "assigned", user_id: "admin1", user_name: null, created_at: NOW.toISOString() });
    expect(ev[0].detail).toMatchObject({ leadWorkerId: w.akram });
  });
});
