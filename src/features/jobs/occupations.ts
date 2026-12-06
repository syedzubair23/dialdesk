import { weekdayOf } from "@/lib/dates";
import { endOf, overlaps } from "@/lib/time";
import { workingRange, type WorkingRange } from "./rules";
import type { Job } from "./types";

/** A worker already on a timed, assigned or done job on a date. */
export type Occupation = { workerId: number; jobId: number; date: string; startTime: string; durationMinutes: number };

export function occupationsOf(jobs: Job[]): Occupation[] {
  return jobs.flatMap((j) => {
    if (j.start_time == null || (j.status !== "assigned" && j.status !== "done")) return [];
    const crew = [...(j.lead_worker_id != null ? [j.lead_worker_id] : []), ...j.helper_ids];
    return crew.map((workerId) => ({ workerId, jobId: j.id, date: j.scheduled_date, startTime: j.start_time as string, durationMinutes: j.duration_minutes }));
  });
}

export type WorkerState = "free" | "busy" | "off";
export type SlotTimes = Map<number, { start_time: string; end_time: string }>;
export type Interval = { date: string; startTime: string; durationMinutes: number };

/** Workers on another job that overlaps the interval (the job being edited doesn't count). Best effort; the server decides. */
export function busyWorkerIds(occupations: Occupation[], at: Interval, exceptJobId: number): Set<number> {
  return new Set(occupations.filter((o) => o.jobId !== exceptJobId && o.date === at.date
    && overlaps(o.startTime, o.durationMinutes, at.startTime, at.durationMinutes)).map((o) => o.workerId));
}

/** A worker's span that day from their slots, as the assignment rules see it. */
export const rangeOf = (worker: { slots: { weekday: number; slotId: number }[] }, slotTimes: SlotTimes) =>
  (weekday: number): WorkingRange | null => workingRange(worker.slots, slotTimes, weekday);

/** Busy beats off. Before a start time is picked everyone reads as free. */
export function workerState(worker: { id: number; slots: { weekday: number; slotId: number }[] }, slotTimes: SlotTimes, at: Interval | null,
  occupations: Occupation[], exceptJobId: number): WorkerState {
  if (!at) return "free";
  if (busyWorkerIds(occupations, at, exceptJobId).has(worker.id)) return "busy";
  const range = rangeOf(worker, slotTimes)(weekdayOf(at.date));
  return range && at.startTime >= range.start && endOf(at.startTime, at.durationMinutes) <= range.end ? "free" : "off";
}
