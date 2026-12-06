import "server-only";
import { db } from "@/lib/db";
import { addDays } from "@/lib/dates";
import { endOf, toMinutes } from "@/lib/time";
import { toJob, type Job } from "./types";

const SELECT = `SELECT j.*, l.name AS lead_name, l.phones AS lead_phones,
    COALESCE(l.site_location, l.mailing_address) AS lead_address, l.size AS lead_size, l.region AS lead_region, l.owner_id AS lead_owner_id,
    (SELECT COALESCE(SUM(p.amount), 0) FROM payments p WHERE p.job_id = j.id) AS paid,
    COALESCE((SELECT json_group_array(jw.worker_id) FROM job_workers jw WHERE jw.job_id = j.id AND jw.role = 'helper'), '[]') AS helper_ids
  FROM jobs j JOIN leads l ON l.id = j.lead_id LEFT JOIN slots s ON s.id = j.slot_id`;
const BY_TIME = "j.start_time IS NULL, j.start_time, s.sort IS NULL, s.sort, j.id";

async function jobs(where: string, order: string, args: (string | number)[]): Promise<Job[]> {
  return (await db().all(`${SELECT} WHERE ${where} ${order}`, args)).map(toJob);
}

export async function getJob(id: number): Promise<Job | null> {
  return (await jobs("j.id = ?", "", [id]))[0] ?? null;
}

export function jobsForDay(date: string): Promise<Job[]> {
  return jobs("j.scheduled_date = ? AND j.status != 'cancelled'", `ORDER BY ${BY_TIME}`, [date]);
}

/** Seven days from `start` (normally a Monday), cancelled jobs left out. */
export function jobsForWeek(start: string): Promise<Job[]> {
  return jobs("j.scheduled_date BETWEEN ? AND ? AND j.status != 'cancelled'", `ORDER BY j.scheduled_date, ${BY_TIME}`,
    [start, addDays(start, 6)]);
}

/** Every backlog job: by preferred date, so overdue ones come first. */
export function backlog(): Promise<Job[]> {
  return jobs("j.status = 'backlog'", `ORDER BY j.scheduled_date, ${BY_TIME}`, []);
}

export const DNC_OPEN_WHERE = "j.status IN ('backlog','assigned') AND l.dnc = 1";

/** Open jobs for customers who have since become do-not-call: the admin decides, nothing is cancelled for them. */
export function dncWithOpenJobs(): Promise<Job[]> {
  return jobs(DNC_OPEN_WHERE, "ORDER BY j.scheduled_date, j.id", []);
}

/** Assigned jobs whose date has passed: the admin must confirm or reschedule them. */
export function needsConfirming(today: string): Promise<Job[]> {
  return jobs("j.status = 'assigned' AND j.scheduled_date < ?", `ORDER BY j.scheduled_date, ${BY_TIME}`, [today]);
}

/** Args: today, today, today. Reads only open jobs up to today through ix_jobs_status (polled every 15 s). */
export const JOB_COUNTS_SQL = `SELECT COALESCE(SUM(scheduled_date = ?), 0) AS today,
    COALESCE(SUM(status = 'assigned' AND scheduled_date < ?), 0) AS late
  FROM jobs WHERE status IN ('backlog','assigned') AND scheduled_date <= ?`;

/** Admin day counts: open jobs on `today`, and assigned jobs from earlier days that still need confirming. */
export async function jobCounts(today: string): Promise<{ today: number; needsConfirming: number }> {
  const row = await db().get(JOB_COUNTS_SQL, [today, today, today]);
  return { today: Number(row?.today ?? 0), needsConfirming: Number(row?.late ?? 0) };
}

export function jobsForLead(leadId: number): Promise<Job[]> {
  return jobs("j.lead_id = ?", "ORDER BY j.scheduled_date DESC, j.id DESC", [leadId]);
}

/** A worker on a job in one of these states is taken for its time (only cancelled jobs free them; untimed jobs never count). */
export const BUSY_STATUSES = "('assigned','done')";

/**
 * True when job `o` overlaps `[start, start + duration)` on a date (half-open: back-to-back is fine).
 * Args, in order: `overlapArgs(date, start, duration)`. The `start_time < end` bound keeps the search on ix_jobs_day_time.
 */
export const OVERLAPS = `o.scheduled_date = ? AND o.start_time < ?
  AND ? < CAST(substr(o.start_time, 1, 2) AS INTEGER) * 60 + CAST(substr(o.start_time, 4, 2) AS INTEGER) + o.duration_minutes
  AND o.status IN ${BUSY_STATUSES}`;

/** Args for OVERLAPS: date, end as HH:MM (compared as text), start in minutes. */
export function overlapArgs(date: string, startTime: string, durationMinutes: number): [string, string, number] {
  return [date, endOf(startTime, durationMinutes), toMinutes(startTime)];
}

/** Args: `...overlapArgs(...)`, exceptJobId. */
export const BUSY_SQL = `SELECT DISTINCT jw.worker_id FROM jobs o JOIN job_workers jw ON jw.job_id = o.id
  WHERE ${OVERLAPS} AND o.id != ?`;

/** Workers on another assigned or done job whose time overlaps this one. */
export async function busyWorkers(date: string, startTime: string, durationMinutes: number, exceptJobId = 0): Promise<Set<number>> {
  const rows = await db().all(BUSY_SQL, [...overlapArgs(date, startTime, durationMinutes), exceptJobId]);
  return new Set(rows.map((r) => Number(r.worker_id)));
}

const WORKER_ON = "(j.lead_worker_id = ? OR EXISTS (SELECT 1 FROM job_workers jw WHERE jw.job_id = j.id AND jw.worker_id = ?))";

/** A worker's assigned jobs from today on (soonest first) and their last 50 done or cancelled jobs (newest first). */
export async function jobsForWorker(workerId: number, today: string): Promise<{ upcoming: Job[]; past: Job[] }> {
  const [upcoming, past] = await Promise.all([
    jobs(`${WORKER_ON} AND j.status = 'assigned' AND j.scheduled_date >= ?`,
      `ORDER BY j.scheduled_date, ${BY_TIME}`, [workerId, workerId, today]),
    jobs(`${WORKER_ON} AND j.status IN ('done','cancelled')`, "ORDER BY j.scheduled_date DESC, j.id DESC LIMIT 50", [workerId, workerId]),
  ]);
  return { upcoming, past };
}

/** Distinct days (done_date within monthStart..monthEnd) the worker finished a job as lead or helper. */
export async function daysWorked(workerId: number, monthStart: string, monthEnd: string): Promise<number> {
  const row = await db().get(
    `SELECT COUNT(DISTINCT j.done_date) AS n FROM jobs j
      WHERE j.status = 'done' AND j.done_date BETWEEN ? AND ? AND ${WORKER_ON}`, [monthStart, monthEnd, workerId, workerId]);
  return Number(row?.n ?? 0);
}
