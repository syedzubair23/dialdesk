import { APPLIED, type Guard } from "./events";

/*
 * Plan statements that ride in a job write's batch. Each one runs only when that batch bumped the job (APPLIED with
 * the job's guard), so a refused job write leaves the plan, the next job and the events untouched.
 */

/** The 'done' event; with an active plan it also keeps the plan's previous dates so Undo done can restore them. */
export function doneEvent(jobId: number, leadId: number, userId: string, doneDate: string, guard: Guard) {
  return {
    sql: `INSERT INTO job_events (job_id, user_id, kind, detail, created_at)
          SELECT ?, ?, 'done', CASE WHEN p.lead_id IS NULL THEN json_object('doneDate', ?)
            ELSE json_object('doneDate', ?, 'prevLastService', p.last_service_date, 'prevNextDue', p.next_due_date,
              'prevSnoozed', p.snoozed_until, 'nextJobId', NULL) END, ?
            FROM (SELECT 1) LEFT JOIN service_plans p ON p.lead_id = ? AND p.active = 1 WHERE ${APPLIED}`,
    args: [jobId, userId, doneDate, doneDate, guard[2], leadId, ...guard],
  };
}

/** The plan after a job: last service = doneDate, due one interval later, snooze cleared. Fixed plans book the next job. */
export function planAfterDone(jobId: number, leadId: number, userId: string, doneDate: string, today: string, guard: Guard) {
  const at = guard[2];
  const nextJob = "(SELECT MAX(id) FROM jobs WHERE lead_id = ? AND source = 'plan' AND status = 'backlog' AND created_at = ?)";
  return [
    { sql: `UPDATE service_plans SET last_service_date = ?, next_due_date = date(?, '+' || interval_days || ' days'),
              snoozed_until = NULL, version = version + 1, updated_at = ? WHERE lead_id = ? AND active = 1 AND ${APPLIED}`,
      args: [doneDate, doneDate, at, leadId, ...guard] },
    // A do-not-call lead keeps its plan dates but gets no new job.
    { sql: `INSERT INTO jobs (lead_id, scheduled_date, status, price, source, created_by, confirmed_at, created_at, updated_at)
            SELECT p.lead_id, MAX(p.next_due_date, ?), 'backlog', p.price, 'plan', ?, NULL, ?, ?
              FROM service_plans p JOIN leads l ON l.id = p.lead_id
             WHERE p.lead_id = ? AND p.active = 1 AND p.kind = 'fixed' AND p.updated_at = ? AND l.dnc = 0
               AND NOT EXISTS (SELECT 1 FROM jobs o WHERE o.lead_id = p.lead_id AND o.status IN ('backlog','assigned'))
               AND ${APPLIED}`,
      args: [today, userId, at, at, leadId, at, ...guard] },
    { sql: `INSERT INTO job_events (job_id, user_id, kind, detail, created_at)
            SELECT ${nextJob}, ?, 'created', '{"source":"plan"}', ? WHERE ${nextJob} IS NOT NULL AND ${APPLIED}`,
      args: [leadId, at, userId, at, leadId, at, ...guard] },
    { sql: `UPDATE job_events SET detail = json_set(detail, '$.nextJobId', ${nextJob})
             WHERE job_id = ? AND kind = 'done' AND created_at = ? AND json_type(detail, '$.prevNextDue') IS NOT NULL AND ${APPLIED}`,
      args: [leadId, at, jobId, at, ...guard] },
  ];
}

/** A cancel without a rebook, when the lead has no other open job, leaves the customer due now: due today, not snoozed. */
export function planAfterCancel(jobId: number, today: string, guard: Guard) {
  return {
    sql: `UPDATE service_plans SET next_due_date = ?, snoozed_until = NULL, version = version + 1, updated_at = ?
           WHERE lead_id = (SELECT lead_id FROM jobs WHERE id = ?) AND active = 1
             AND NOT EXISTS (SELECT 1 FROM jobs o WHERE o.lead_id = service_plans.lead_id AND o.id != ? AND o.status IN ('backlog','assigned'))
             AND ${APPLIED}`,
    args: [today, guard[2], jobId, jobId, ...guard],
  };
}
