import "server-only";
import { db } from "@/lib/db";
import { isRealDate, localDate } from "@/lib/dates";
import type { SessionUser } from "@/lib/guard-core";
import type { Result } from "@/lib/result";
import { getSettings } from "@/features/settings/queries";
import { bookedJobChanged } from "./booked-change";
import { APPLIED, eventStatement, type Guard } from "./events";
import { doneEvent, planAfterCancel, planAfterDone } from "./plan-sync";
import { getJob } from "./reads";
import { NOTE_FOR_OTHER, OTHER_REASON, checkDoneDate } from "./rules";
import { PAST, bump, precheck, settle } from "./write-guard";

const fail = (error: string) => ({ ok: false as const, error });

/** Done also moves the lead's active plan on and, for a fixed plan, books the next job (see plan-sync). */
export async function markJobDone(user: SessionUser, input: { jobId: number; version: number; doneDate: string }, now = new Date()): Promise<Result> {
  const { jobId, version, doneDate } = input;
  const job = await getJob(jobId);
  const pre = precheck(job, version, "done");
  if (pre || !job) return fail(pre ?? "");
  if (!isRealDate(doneDate)) return fail("Check the done date");
  const dateError = checkDoneDate(doneDate, job.scheduled_date, localDate(now));
  if (dateError) return fail(dateError);
  const at = now.toISOString();
  const guard: Guard = [jobId, version + 1, at];
  await db().batch([
    { sql: bump("status = 'done', done_date = ?, done_at = ?", "done"), args: [doneDate, at, at, jobId, version] },
    doneEvent(jobId, job.lead_id, user.id, doneDate, guard),
    ...planAfterDone(jobId, job.lead_id, user.id, doneDate, localDate(now), guard),
  ], "immediate");
  return settle(jobId, version, at, "done");
}

export type CancelInput = { jobId: number; version: number; reason: string; note?: string; rebookDate?: string };

/** The newest backlog job of the cancelled job's lead created by this write (the rebooked one). */
const REBOOKED = "(SELECT MAX(id) FROM jobs WHERE lead_id = (SELECT lead_id FROM jobs WHERE id = ?) AND created_at = ? AND status = 'backlog')";

/**
 * Cancel keeps the crew rows as history. With `rebookDate`, a new backlog job copies lead, price, helpers and source;
 * without it, the lead's active plan becomes due today.
 */
export async function cancelJob(user: SessionUser, input: CancelInput, now = new Date()): Promise<Result> {
  const { jobId, version, reason, rebookDate } = input;
  const note = input.note?.trim() || null;
  if (!(await getSettings()).cancelReasons.includes(reason)) return fail("Pick a reason from the list");
  if (reason === OTHER_REASON && !note) return fail(NOTE_FOR_OTHER);
  if (rebookDate !== undefined) {
    if (!isRealDate(rebookDate) || rebookDate < localDate(now)) return fail(PAST);
    const lead = await db().get("SELECT l.dnc FROM jobs j JOIN leads l ON l.id = j.lead_id WHERE j.id = ?", [jobId]);
    if (lead && Number(lead.dnc)) return fail("This customer is do-not-call");
  }
  const at = now.toISOString();
  const guard: Guard = [jobId, version + 1, at];
  const followUp = rebookDate === undefined ? [planAfterCancel(jobId, localDate(now), guard)] : [
    // The rebooked job keeps the length but gets no time: it waits in the backlog until it is assigned again.
    { sql: `INSERT INTO jobs (lead_id, scheduled_date, status, duration_minutes, helpers_needed, price, source, created_by, confirmed_at,
               created_at, updated_at)
             SELECT lead_id, ?, 'backlog', duration_minutes, helpers_needed, price, source, ?, ?, ?, ? FROM jobs WHERE id = ? AND version = ? AND updated_at = ?`,
      args: [rebookDate, user.id, at, at, at, ...guard] },
    { sql: `INSERT INTO job_events (job_id, user_id, kind, detail, created_at)
             SELECT ?, ?, 'rebooked', json_object('toJobId', ${REBOOKED}), ? WHERE ${APPLIED}`,
      args: [jobId, user.id, jobId, at, at, ...guard] },
    { sql: `INSERT INTO job_events (job_id, user_id, kind, detail, created_at)
             SELECT ${REBOOKED}, ?, 'rebooked', json_object('fromJobId', ?), ? WHERE ${APPLIED}`,
      args: [jobId, at, user.id, jobId, at, ...guard] },
  ];
  await db().batch([
    { sql: bump("status = 'cancelled', cancel_reason = ?, cancel_note = ?", "cancel"), args: [reason, note, at, jobId, version] },
    eventStatement(jobId, user.id, "cancelled", { reason, note }, guard),
    ...followUp,
    bookedJobChanged(jobId, { kind: "cancelled", reason }, guard, at, user.id),
  ], "immediate");
  return settle(jobId, version, at, "cancel");
}
