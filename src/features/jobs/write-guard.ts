import "server-only";
import { db } from "@/lib/db";
import type { Result } from "@/lib/result";
import { getSettings, listSlots } from "@/features/settings/queries";
import { listWorkers } from "@/features/workers/queries";
import { OVERLAPS, busyWorkers, overlapArgs } from "./reads";
import { PAST, canTransition, checkAssignment, transitionError, workingRange, type JobAction, type TimeWindow } from "./rules";
import { JOB_STATUSES, type JobStatus } from "./types";

export const STALE = "This changed. Reload to see the latest.";
export const MISSING = "This job no longer exists";
export { PAST };

/** `status IN (...)` SQL for the statuses an action may start from (rules.ts is the source of truth). */
export function fromStatuses(action: JobAction): string {
  return `status IN (${JOB_STATUSES.filter((s) => canTransition(s, action)).map((s) => `'${s}'`).join(",")})`;
}

/** Statement 1 of every job write: bumps version + updated_at only from the expected version and status. */
export function bump(set: string, action: JobAction, extraWhere = ""): string {
  return `UPDATE jobs SET ${set}, version = version + 1, updated_at = ? WHERE id = ? AND version = ? AND ${fromStatuses(action)}${extraWhere}`;
}

/**
 * SQL that is true when none of `n` workers is on another assigned or done job overlapping the new time that date.
 * Args, in order: `...overlapArgs(date, startTime, durationMinutes)`, exceptJobId (0 for a new job), then the `n` worker ids.
 */
export function freeGuard(n: number): string {
  return `NOT EXISTS (SELECT 1 FROM jobs o WHERE ${OVERLAPS} AND o.id != ?
    AND EXISTS (SELECT 1 FROM job_workers jw WHERE jw.job_id = o.id AND jw.worker_id IN (${Array(n).fill("?").join(",")})))`;
}

export type Crew = { date: string; startTime: string; durationMinutes: number; slotId: number | null; leadWorkerId: number; helperIds: number[] };

/** The args `freeGuard(n)` expects for this crew. */
export function freeArgs(c: Crew, exceptJobId: number): (string | number)[] {
  return [...overlapArgs(c.date, c.startTime, c.durationMinutes), exceptJobId, c.leadWorkerId, ...c.helperIds];
}

export const OPEN_JOB = "SELECT 1 FROM jobs WHERE lead_id = ? AND status IN ('backlog','assigned')";

/** Why a new job can't be made for this lead (gone, do-not-call, already has an open job), or null. */
export async function leadBlocker(leadId: number): Promise<string | null> {
  const lead = await db().get(`SELECT dnc, EXISTS (${OPEN_JOB}) AS open FROM leads WHERE id = ?`, [leadId, leadId]);
  if (!lead) return "This lead no longer exists";
  if (Number(lead.dnc)) return "This customer is do-not-call";
  return Number(lead.open) ? "This customer already has an open job" : null;
}

export const DNC_JOB = "This customer is do-not-call. Cancel the job instead.";
/** Appended to a job write's guard: the job's customer is not do-not-call (so no crew is sent and no date moves). */
export const NOT_DNC = " AND NOT EXISTS (SELECT 1 FROM leads l WHERE l.id = jobs.lead_id AND l.dnc = 1)";

/** DNC_JOB when the job's customer is do-not-call, else null. */
export async function dncBlocker(jobId: number): Promise<string | null> {
  const row = await db().get("SELECT l.dnc FROM jobs j JOIN leads l ON l.id = j.lead_id WHERE j.id = ?", [jobId]);
  return row && Number(row.dnc) ? DNC_JOB : null;
}

/** The `assigned` event detail for a crew. */
export function assignedDetail(c: Crew, offDay: boolean) {
  return { slotId: c.slotId, date: c.date, startTime: c.startTime, durationMinutes: c.durationMinutes, leadWorkerId: c.leadWorkerId,
    helperIds: c.helperIds, ...(offDay ? { offDay: true } : {}) };
}

const SLOT_OFF = "That slot is switched off";

/** Runs the assignment rules with fresh data; `offDay` is true when an override was needed. */
export async function checkCrew(c: Crew, jobId: number, today: string, nowHHMM: string,
  allowOffDay: boolean): Promise<{ error: string | null; offDay: boolean }> {
  const [workers, slots, settings, busy] = await Promise.all([listWorkers(), listSlots({ includeInactive: true }), getSettings(),
    busyWorkers(c.date, c.startTime, c.durationMinutes, jobId)]);
  const active = new Map(slots.filter((s) => s.active).map((s) => [s.id, s]));
  let window: TimeWindow | null = null;
  if (c.slotId !== null) {
    const slot = active.get(c.slotId);
    if (!slot) return { error: SLOT_OFF, offDay: false };
    window = { start: slot.start_time, end: slot.end_time, label: slot.label };
  }
  const map = new Map(workers.map((w) => [w.id, { name: w.name, active: w.active, slots: w.slots,
    range: (weekday: number) => workingRange(w.slots, active, weekday) }]));
  const check = { ...c, window, today, nowHHMM, dayStart: settings.dayStart, dayEnd: settings.dayEnd, workers: map, busy };
  const error = checkAssignment({ ...check, allowOffDay });
  const offDay = !error && allowOffDay && checkAssignment({ ...check, allowOffDay: false }) !== null;
  return { error, offDay };
}

/** The first of these workers who is busy at that time, as the rules phrase it. */
export async function busyMessage(c: Crew, jobId: number): Promise<string | null> {
  const busy = await busyWorkers(c.date, c.startTime, c.durationMinutes, jobId);
  const id = [c.leadWorkerId, ...c.helperIds].find((w) => busy.has(w));
  if (id === undefined) return null;
  const row = await db().get("SELECT name FROM workers WHERE id = ?", [id]);
  return `${row ? String(row.name) : "A worker"} is already on a job then`;
}

/**
 * After a guarded batch: ok when the job carries this write's version and timestamp; otherwise
 * explain why (missing job, busy worker, status no longer allows it, or a stale version).
 */
export async function settle(jobId: number, version: number, at: string, action: JobAction,
  explainBusy?: () => Promise<string | null>): Promise<Result> {
  const row = await db().get("SELECT version, updated_at, status FROM jobs WHERE id = ?", [jobId]);
  if (!row) return { ok: false, error: MISSING };
  if (Number(row.version) === version + 1 && row.updated_at === at) return { ok: true };
  const busy = explainBusy ? await explainBusy() : null;
  if (busy) return { ok: false, error: busy };
  const status = String(row.status) as JobStatus;
  if (!canTransition(status, action)) return { ok: false, error: transitionError(status) };
  return { ok: false, error: STALE };
}

/** Pre-write check of the loaded job: exists, allows the action, version current. */
export function precheck(job: { status: JobStatus; version: number } | null, version: number, action: JobAction): string | null {
  if (!job) return MISSING;
  if (!canTransition(job.status, action)) return transitionError(job.status);
  if (job.version !== version) return STALE;
  return null;
}
