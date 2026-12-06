import "server-only";
import { db } from "@/lib/db";
import { isRealDate, localDate } from "@/lib/dates";
import type { SessionUser } from "@/lib/guard-core";
import type { Result } from "@/lib/result";
import { localNowHHMM } from "@/lib/time";
import { getSettings } from "@/features/settings/queries";
import { bookedJobChanged } from "./booked-change";
import { APPLIED, eventStatement, type Guard } from "./events";
import { getJob } from "./reads";
import { NOT_DNC, OPEN_JOB, PAST, assignedDetail, bump, busyMessage, checkCrew, dncBlocker, freeArgs, freeGuard, leadBlocker, precheck, settle,
  type Crew } from "./write-guard";

export { cancelJob, markJobDone } from "./close";
export { createAssignedJob } from "./create-assigned";
export { undoJobDone } from "./undo";

const fail = (error: string) => ({ ok: false as const, error });

/** A backlog job; a start time given here is only a preference (untimed jobs are never busy). */
export type CreateJobInput = { leadId: number; date: string; slotId?: number | null; startTime?: string; durationMinutes?: number;
  source: "booking" | "manual"; price?: number | null };

export async function createJob(user: SessionUser, input: CreateJobInput, now = new Date()): Promise<{ ok: true; id: number } | { ok: false; error: string }> {
  if (!isRealDate(input.date) || input.date < localDate(now)) return fail(PAST);
  const at = now.toISOString();
  const { defaultDurationMinutes } = await getSettings();
  const [insert] = await db().batch([
    { sql: `INSERT INTO jobs (lead_id, scheduled_date, slot_id, start_time, duration_minutes, status, price, source, created_by,
               confirmed_at, created_at, updated_at)
             SELECT id, ?, ?, ?, COALESCE(?, ${defaultDurationMinutes}), 'backlog', ?, ?, ?, ?, ?, ? FROM leads WHERE id = ? AND dnc = 0 AND NOT EXISTS (${OPEN_JOB})`,
      args: [input.date, input.slotId ?? null, input.startTime ?? null, input.durationMinutes ?? null, input.price ?? null, input.source,
        user.id, input.source === "booking" ? at : null, at, at, input.leadId, input.leadId] },
    { sql: `INSERT INTO job_events (job_id, user_id, kind, detail, created_at)
             SELECT id, ?, 'created', ?, ? FROM jobs WHERE id = last_insert_rowid() AND lead_id = ? AND created_at = ?`,
      args: [user.id, JSON.stringify({ source: input.source }), at, input.leadId, at] },
  ], "immediate");
  if (Number(insert.rowsAffected) === 1) return { ok: true, id: Number(insert.lastInsertRowid) };
  return fail((await leadBlocker(input.leadId)) ?? "This customer already has an open job");
}

/** Replace a job's crew; applies only if the guarded bump in the same batch did. */
export function crewStatements(jobId: number, leadWorkerId: number, helperIds: number[], guard: Guard) {
  const put = (worker: number, role: string) => ({
    sql: `INSERT INTO job_workers (job_id, worker_id, role) SELECT ?, ?, ? WHERE ${APPLIED}`, args: [jobId, worker, role, ...guard] });
  return [{ sql: `DELETE FROM job_workers WHERE job_id = ? AND ${APPLIED}`, args: [jobId, ...guard] },
    put(leadWorkerId, "lead"), ...helperIds.map((h) => put(h, "helper"))];
}

export type AssignInput = { jobId: number; version: number; date: string; startTime: string; durationMinutes: number;
  slotId: number | null; leadWorkerId: number; helperIds: number[]; helpersNeeded: number; allowOffDay?: boolean };

export async function assignJob(user: SessionUser, input: AssignInput, now = new Date()): Promise<Result> {
  const { jobId, version, date, startTime, durationMinutes, slotId, leadWorkerId } = input;
  const job = await getJob(jobId);
  const pre = precheck(job, version, "assign");
  if (pre || !job) return fail(pre ?? "");
  if (!isRealDate(date)) return fail(PAST);
  const dnc = await dncBlocker(jobId);
  if (dnc) return fail(dnc);
  const crew: Crew = { date, startTime, durationMinutes, slotId, leadWorkerId, helperIds: [...new Set(input.helperIds)] };
  const { error, offDay } = await checkCrew(crew, jobId, localDate(now), localNowHHMM(now), input.allowOffDay ?? false);
  if (error) return fail(error);
  const at = now.toISOString();
  const guard: Guard = [jobId, version + 1, at];
  await db().batch([
    { sql: bump(`status = 'assigned', scheduled_date = ?, start_time = ?, duration_minutes = ?, slot_id = ?, lead_worker_id = ?,
        helpers_needed = ?`, "assign", ` AND ${freeGuard(1 + crew.helperIds.length)}${NOT_DNC}`),
      args: [date, startTime, durationMinutes, slotId, leadWorkerId, input.helpersNeeded, at, jobId, version, ...freeArgs(crew, jobId)] },
    ...crewStatements(jobId, leadWorkerId, crew.helperIds, guard),
    eventStatement(jobId, user.id, "assigned", assignedDetail(crew, offDay), guard),
    ...(date !== job.scheduled_date ? [bookedJobChanged(jobId, { kind: "moved", date, startTime }, guard, at, user.id)] : []),
  ], "immediate");
  return settle(jobId, version, at, "assign", async () => (await dncBlocker(jobId)) ?? busyMessage(crew, jobId));
}

/** Back to backlog: date, time and slot stay, the crew is cleared. */
export async function unassignJob(user: SessionUser, input: { jobId: number; version: number }, now = new Date()): Promise<Result> {
  const { jobId, version } = input;
  const at = now.toISOString();
  const guard: Guard = [jobId, version + 1, at];
  await db().batch([
    { sql: bump("status = 'backlog', lead_worker_id = NULL", "unassign"), args: [at, jobId, version] },
    { sql: `DELETE FROM job_workers WHERE job_id = ? AND ${APPLIED}`, args: [jobId, ...guard] },
    eventStatement(jobId, user.id, "unassigned", { reason: "admin" }, guard),
  ], "immediate");
  return settle(jobId, version, at, "unassign");
}

export type RescheduleInput = { jobId: number; version: number; date: string; slotId: number | null; startTime?: string;
  durationMinutes?: number };

/**
 * A new date, time and window; leaving the time out keeps the job's own. An assigned job must have a time, and keeps its crew only if the crew passes the assignment
 * rules there (no off-day override); a backlog job may stay untimed.
 */
export async function rescheduleJob(user: SessionUser, input: RescheduleInput, now = new Date()): Promise<Result> {
  const { jobId, version, date, slotId } = input;
  const job = await getJob(jobId);
  const pre = precheck(job, version, "reschedule");
  if (pre || !job) return fail(pre ?? "");
  if (!isRealDate(date) || date < localDate(now)) return fail(PAST);
  const dnc = await dncBlocker(jobId);
  if (dnc) return fail(dnc);
  if (slotId !== null && !(await db().get("SELECT 1 AS x FROM slots WHERE id = ? AND active = 1", [slotId]))) {
    return fail("That slot is switched off");
  }
  // No time given keeps the job's own time and duration; it can't be cleared from here.
  const startTime = input.startTime ?? job.start_time;
  const durationMinutes = input.durationMinutes ?? job.duration_minutes;
  let where = " AND status = 'backlog'";
  let whereArgs: (number | string)[] = [];
  let explain: (() => Promise<string | null>) | undefined;
  if (job.status === "assigned") {
    if (startTime === null) return fail("Pick a start time");
    const crew: Crew = { date, startTime, durationMinutes, slotId, leadWorkerId: job.lead_worker_id ?? 0, helperIds: job.helper_ids };
    const { error } = await checkCrew(crew, jobId, localDate(now), localNowHHMM(now), false);
    if (error) return fail(error);
    where = ` AND status = 'assigned' AND ${freeGuard(1 + crew.helperIds.length)}`;
    whereArgs = freeArgs(crew, jobId);
    explain = () => busyMessage(crew, jobId);
  }
  const at = now.toISOString();
  const guard: Guard = [jobId, version + 1, at];
  const detail = { from: { date: job.scheduled_date, slotId: job.slot_id, startTime: job.start_time, durationMinutes: job.duration_minutes },
    to: { date, slotId, startTime, durationMinutes } };
  await db().batch([
    { sql: bump("scheduled_date = ?, slot_id = ?, start_time = ?, duration_minutes = ?", "reschedule", where + NOT_DNC),
      args: [date, slotId, startTime, durationMinutes, at, jobId, version, ...whereArgs] },
    eventStatement(jobId, user.id, "rescheduled", detail, guard),
    ...(date !== job.scheduled_date ? [bookedJobChanged(jobId, { kind: "moved", date, startTime }, guard, at, user.id)] : []),
  ], "immediate");
  return settle(jobId, version, at, "reschedule", async () => (await dncBlocker(jobId)) ?? (explain ? explain() : null));
}
