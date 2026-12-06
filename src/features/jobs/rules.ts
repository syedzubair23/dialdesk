import { isQuarter, toMinutes } from "@/lib/time";
import { daysBetween, weekdayOf } from "@/lib/dates";
import type { JobStatus } from "./types";

export type JobAction = "assign" | "unassign" | "done" | "undo_done" | "cancel" | "reschedule" | "price";

const TRANSITIONS: Record<JobAction, readonly JobStatus[]> = {
  assign: ["backlog", "assigned"],
  unassign: ["assigned"],
  done: ["assigned"],
  undo_done: ["done"],
  cancel: ["backlog", "assigned"],
  reschedule: ["backlog", "assigned"],
  price: ["backlog", "assigned", "done"],
};

export function canTransition(from: JobStatus, action: JobAction): boolean {
  return TRANSITIONS[action].includes(from);
}

export function transitionError(status: JobStatus): string {
  return `This job is ${status} and can't be changed that way`;
}

export const PAST = "Pick today or a later date";
export const OTHER_REASON = "Other";
export const NOTE_FOR_OTHER = "Add a note for Other";

export type WorkerInfo = { name: string; active: boolean; slots: { weekday: number; slotId: number }[] };

export type TimeWindow = { start: string; end: string; label: string };
export type WorkingRange = { start: string; end: string };

export type AssignmentCheck = {
  date: string; startTime: string; durationMinutes: number; window: TimeWindow | null;
  leadWorkerId: number; helperIds: number[]; today: string; nowHHMM: string; dayStart: string; dayEnd: string;
  workers: Map<number, WorkerInfo & { range: (weekday: number) => WorkingRange | null }>;
  busy: Set<number>; allowOffDay: boolean;
};

/** A worker's span for a weekday: earliest slot start to latest slot end (a lunch gap is not off time). */
export function workingRange(
  slots: { weekday: number; slotId: number }[],
  slotTimes: Map<number, { start_time: string; end_time: string }>,
  weekday: number,
): WorkingRange | null {
  let start: string | null = null;
  let end: string | null = null;
  for (const s of slots) {
    const t = s.weekday === weekday ? slotTimes.get(s.slotId) : undefined;
    if (!t) continue;
    if (start === null || t.start_time < start) start = t.start_time;
    if (end === null || t.end_time > end) end = t.end_time;
  }
  return start !== null && end !== null ? { start, end } : null;
}

/** `nowHHMM` is the team-time-zone clock (see localNowHHMM), so the browser's zone never matters. */
export function isPastTime(date: string, startTime: string, today: string, nowHHMM: string): boolean {
  return date === today && startTime < nowHHMM;
}

/** Where and when a job sits, before any worker is considered. */
export type TimeCheck = Pick<AssignmentCheck, "date" | "startTime" | "durationMinutes" | "window" | "today" | "nowHHMM" | "dayStart" | "dayEnd">;

/** The time rules alone (past, quarter hour, visible day, time window); first failing rule wins. */
export function checkTime(a: TimeCheck): string | null {
  if (a.date < a.today) return PAST;
  if (isPastTime(a.date, a.startTime, a.today, a.nowHHMM)) return "Pick a time from now on";
  if (!isQuarter(a.startTime)) return "Use 15-minute steps";
  const start = toMinutes(a.startTime);
  const end = start + a.durationMinutes;
  if (start < toMinutes(a.dayStart) || end > toMinutes(a.dayEnd)) {
    return `Keep the job between ${a.dayStart} and ${a.dayEnd}`;
  }
  if (a.window && (start < toMinutes(a.window.start) || end > toMinutes(a.window.end))) {
    return `This job must stay within ${a.window.label} (${a.window.start}–${a.window.end}). Open it to change the time window.`;
  }
  return null;
}

/** First failing rule wins; returns the error message or null when the assignment is allowed. */
export function checkAssignment(a: AssignmentCheck): string | null {
  const time = checkTime(a);
  if (time) return time;
  const start = toMinutes(a.startTime);
  const end = start + a.durationMinutes;
  if (a.helperIds.includes(a.leadWorkerId)) return "The lead worker can't also be a helper";

  const weekday = weekdayOf(a.date);
  for (const id of [a.leadWorkerId, ...new Set(a.helperIds)]) {
    const worker = a.workers.get(id);
    if (!worker) return "That worker no longer exists";
    if (!worker.active) return `${worker.name} is inactive`;
    if (!a.allowOffDay) {
      const range = worker.range(weekday);
      if (!range || start < toMinutes(range.start) || end > toMinutes(range.end)) {
        return `${worker.name} isn't working then. Tick 'Assign anyway' to override.`;
      }
    }
    if (a.busy.has(id)) return `${worker.name} is already on a job then`;
  }
  return null;
}

/** A done date may not be after today, nor more than 60 days before the scheduled date. */
export function checkDoneDate(doneDate: string, scheduledDate: string, today: string): string | null {
  if (doneDate > today) return "Done date can't be in the future";
  if (daysBetween(doneDate, scheduledDate) > 60) return "Check the done date";
  return null;
}
