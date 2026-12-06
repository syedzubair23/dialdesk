import { describe, expect, it } from "vitest";
import { describeEvent } from "@/features/jobs/timeline-text";
import { parseScheduleParams } from "@/features/jobs/schedule-params";
import { occupationsOf, workerState } from "@/features/jobs/occupations";

const ctx = { workers: new Map([[1, "Akram"]]), slots: new Map([[1, "Morning"], [2, "Afternoon"]]) };

describe("describeEvent", () => {
  it("assigned", () => {
    expect(describeEvent("assigned", { slotId: 1, date: "2030-12-02", leadWorkerId: 1, helperIds: [5] }, ctx))
      .toBe("Assigned to Akram (+1 helper), Morning, 2 Dec");
  });
  it("cancelled with a note", () => {
    expect(describeEvent("cancelled", { reason: "Weather", note: "rain" }, ctx)).toBe("Cancelled: Weather — rain");
  });
  it("rescheduled", () => {
    expect(describeEvent("rescheduled", { from: { date: "2030-12-02", slotId: 1 }, to: { date: "2030-12-03", slotId: 2 } }, ctx))
      .toBe("Moved from 2 Dec Morning to 3 Dec Afternoon");
  });
  it("rebooked and unassigned reasons", () => {
    expect(describeEvent("rebooked", { toJobId: 7 }, ctx)).toBe("Rebooked as job 7");
    expect(describeEvent("unassigned", { reason: "slot_off" }, ctx)).toBe("Back in the backlog: slot switched off");
    expect(describeEvent("rescheduled", { reason: "slot_off", slotId: 2, from: { date: "2026-12-03", slotId: 2 }, to: { date: "2026-12-03" } }, ctx))
      .toBe("Slot switched off: waits without a slot");
  });
});

describe("schedule helpers", () => {
  it("falls back to today for a bad date", () => {
    expect(parseScheduleParams({ date: "2030-02-31" }, "2030-01-01")).toMatchObject({ date: "2030-01-01", view: "day", jobId: null });
    expect(parseScheduleParams({ date: "2030-02-03", job: "4" }, "2030-01-01")).toMatchObject({ date: "2030-02-03", jobId: 4 });
  });
  it("busy beats off, touching jobs don't clash, and the job itself doesn't count", () => {
    const worker = { id: 1, slots: [{ weekday: 3, slotId: 1 }] };
    const slotTimes = new Map([[1, { start_time: "08:00", end_time: "12:00" }]]);
    const occ = [{ workerId: 1, jobId: 9, date: "2030-01-02", startTime: "09:00", durationMinutes: 60 }];
    const at = (startTime: string, date = "2030-01-02") => ({ date, startTime, durationMinutes: 60 });
    expect(workerState(worker, slotTimes, at("09:30"), occ, 0)).toBe("busy");
    expect(workerState(worker, slotTimes, at("10:00"), occ, 0)).toBe("free");
    expect(workerState(worker, slotTimes, at("09:30"), occ, 9)).toBe("free");
    expect(workerState(worker, slotTimes, at("11:30"), [], 0)).toBe("off");
    expect(workerState(worker, slotTimes, at("09:00", "2030-01-03"), [], 0)).toBe("off");
    expect(workerState(worker, slotTimes, null, occ, 0)).toBe("free");
    expect(occupationsOf([])).toEqual([]);
  });
});
