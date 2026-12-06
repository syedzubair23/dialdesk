import { formatSize } from "@/lib/format";
import type { EventInput } from "@fullcalendar/react";
import { addDays, weekdayOf } from "@/lib/dates";
import { endOf, fromMinutes, toMinutes } from "@/lib/time";
import { jobStatusStyle } from "../job-status";
import type { Job } from "../types";

type Person = { id: number; name: string };
type Range = { start: string; end: string } | null;
/** A worker's working hours on a weekday (0 = Sunday), or null when they are off all day. */
export type RangeFor<W extends Person = Person> = (worker: W, weekday: number) => Range;

/** Wall-clock ISO for FullCalendar (read in UTC, so it never shifts). */
const at = (date: string, hhmm: string) => `${date}T${hhmm}:00`;
const week = (start: string) => Array.from({ length: 7 }, (_, i) => addDays(start, i));

/** "Akram Khan" → "AK", "Bilal" → "BI": workers are told apart by initials, never colour. */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "";
  const letters = words.length === 1 ? words[0].slice(0, 2) : words[0][0] + words[words.length - 1][0];
  return letters.toUpperCase();
}

function titleOf(job: Job, lead: Person | undefined): string {
  const parts = [lead && initials(lead.name), job.lead_name ?? `Lead ${job.lead_id}`, formatSize(job.lead_size), jobStatusStyle(job.status).label];
  if (job.helper_ids.length > 0) parts.push(`+${job.helper_ids.length}`);
  return parts.filter(Boolean).join(" · ");
}

/** Timed, non-cancelled jobs as chips. The worker filter matches the lead or any helper. Only assigned jobs can be dragged. */
export function jobEvents(jobs: Job[], workers: Person[], filter: Set<number> | null): EventInput[] {
  const byId = new Map(workers.map((w) => [w.id, w]));
  const shown = (j: Job) => !filter || (j.lead_worker_id != null && filter.has(j.lead_worker_id)) || j.helper_ids.some((id) => filter.has(id));
  return jobs.filter((j) => j.start_time != null && j.status !== "cancelled" && shown(j)).map((j) => {
    const start = j.start_time as string;
    const { bg, fg } = jobStatusStyle(j.status);
    return {
      id: `job:${j.id}`, start: at(j.scheduled_date, start), end: at(j.scheduled_date, endOf(start, j.duration_minutes)),
      title: titleOf(j, j.lead_worker_id != null ? byId.get(j.lead_worker_id) : undefined),
      // v7 names: one className string; color/contrastColor paint the chip with the status pair.
      className: `job-${j.status}`, color: bg, contrastColor: fg, editable: j.status === "assigned", extendedProps: { jobId: j.id },
    };
  });
}

/** Per day of the week: how many of these workers work, and who is off (for "3 of 5 working"). No workers, no line. */
export function dayHeaderCounts<W extends Person>(workers: W[], weekStart: string, rangeFor: RangeFor<W>): Record<string, { working: number; total: number; off: string[] }> {
  if (workers.length === 0) return {};
  return Object.fromEntries(week(weekStart).map((date) => {
    const off = workers.filter((w) => !rangeFor(w, weekdayOf(date))).map((w) => w.name);
    return [date, { working: workers.length - off.length, total: workers.length, off }];
  }));
}

/** Muted "Off" blocks for the visible hours one worker does not work. */
export function offBackground<W extends Person>(worker: W, weekStart: string, rangeFor: RangeFor<W>, dayStart: string, dayEnd: string): EventInput[] {
  const block = (date: string, start: string, end: string): EventInput =>
    ({ id: `off:${worker.id}:${date}:${start}`, start: at(date, start), end: at(date, end), display: "background", title: "Off", className: "job-off" });
  return week(weekStart).flatMap((date) => {
    const r = rangeFor(worker, weekdayOf(date));
    if (!r) return [block(date, dayStart, dayEnd)];
    const out: EventInput[] = [];
    if (toMinutes(r.start) > toMinutes(dayStart)) out.push(block(date, dayStart, r.start));
    if (toMinutes(r.end) < toMinutes(dayEnd)) out.push(block(date, r.end, dayEnd));
    return out;
  });
}

/** The single filtered worker; off blocks only make sense for one person. */
export function soloWorker<W extends Person>(filter: Set<number> | null, workers: W[]): W | null {
  if (!filter || filter.size !== 1) return null;
  const [id] = filter;
  return workers.find((w) => w.id === id) ?? null;
}

/** The grid's hours: the working day, widened to fit any shown job outside it (say, after the hours were narrowed), so none is hidden. */
export function visibleHours(jobs: Job[], dayStart: string, dayEnd: string): { start: string; end: string } {
  let start = toMinutes(dayStart);
  let end = toMinutes(dayEnd);
  for (const j of jobs) {
    if (j.start_time == null || j.status === "cancelled") continue;
    start = Math.min(start, toMinutes(j.start_time));
    end = Math.max(end, toMinutes(j.start_time) + j.duration_minutes);
  }
  return { start: fromMinutes(start), end: fromMinutes(end) };
}
