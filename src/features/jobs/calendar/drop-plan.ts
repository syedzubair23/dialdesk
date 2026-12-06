import { fromMinutes, toMinutes } from "@/lib/time";
import { checkTime, type TimeWindow } from "../rules";
import type { Job } from "../types";

/** Where a job sits on the grid. */
export type Placement = { date: string; startTime: string; durationMinutes: number };
export type DropContext = { today: string; nowHHMM: string; dayStart: string; dayEnd: string; window: TimeWindow | null };
export type RescheduleInput = { jobId: number; version: number; date: string; slotId: number | null; startTime: string; durationMinutes: number };
export type DropPlan = { kind: "none" } | { kind: "reschedule"; input: RescheduleInput } | { kind: "error"; message: string };

const MAX_MINUTES = 480;
/** A click selects one snap cell (15 minutes); anything longer was dragged out on purpose. */
const CLICK_MINUTES = 15;

/** FullCalendar runs in UTC with wall-clock times, so a Date's UTC fields are the team-time-zone time shown. */
const dateOf = (d: Date) => d.toISOString().slice(0, 10);
const timeOf = (d: Date) => d.toISOString().slice(11, 16);

/** The grid position of a dragged or resized event. */
export function placementOf(start: Date, end: Date): Placement {
  return { date: dateOf(start), startTime: timeOf(start), durationMinutes: Math.round((end.getTime() - start.getTime()) / 60_000) };
}

/** A dragged or resized job: nothing, a reschedule (worker and window kept), or the reason it can't go there. The server checks the crew. */
export function planDrop(job: Job, next: Placement, ctx: DropContext): DropPlan {
  if (job.scheduled_date === next.date && job.start_time === next.startTime && job.duration_minutes === next.durationMinutes) return { kind: "none" };
  const problem = checkTime({ ...next, ...ctx });
  if (problem) return { kind: "error", message: problem };
  return { kind: "reschedule", input: { jobId: job.id, version: job.version, slotId: job.slot_id, ...next } };
}

/** An empty-time click or drag → the new job's placement. A click takes the default length, shortened to end by dayEnd. */
export function planSelect(start: Date, end: Date, ctx: Omit<DropContext, "window"> & { defaultDurationMinutes: number }): Placement | { error: string } {
  const picked = placementOf(start, end);
  const endsNextDay = dateOf(end) !== picked.date && timeOf(end) !== "00:00";
  if (endsNextDay || picked.durationMinutes > 24 * 60) return { error: "Keep the job within one day" };
  if (picked.durationMinutes > MAX_MINUTES) return { error: "Keep a job to 8 hours or less" };
  const room = toMinutes(ctx.dayEnd) - toMinutes(picked.startTime);
  const durationMinutes = picked.durationMinutes <= CLICK_MINUTES ? Math.max(CLICK_MINUTES, Math.min(ctx.defaultDurationMinutes, room)) : picked.durationMinutes;
  const placement = { ...picked, durationMinutes };
  const problem = checkTime({ ...placement, ...ctx, window: null });
  return problem ? { error: problem } : placement;
}

/** "09:00–10:30" for toasts and labels. */
export const spanText = (p: Placement) => `${p.startTime}–${fromMinutes(toMinutes(p.startTime) + p.durationMinutes)}`;
