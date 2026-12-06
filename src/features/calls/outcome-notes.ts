import { SERVICE } from "@/lib/labels";
import type { SessionUser } from "@/lib/guard-core";
import { dayDate } from "@/features/jobs/slip";
import { sharesPhoneWith } from "./phone-match";
import { text, toAdmins, toAdminsPerRow, toUser, type Sql } from "@/features/notifications/write";

const LEAD_NAME = "COALESCE(l.name, 'Lead ' || l.id)";

// The job this write's event row of that kind belongs to. The row stands in for "this write applied": it carries the
// caller, the lead's job and the write's timestamp, and exists only if the booking batch got that far.
const EVENT_JOB = `(SELECT e.job_id FROM job_events e JOIN jobs j ON j.id = e.job_id
                     WHERE j.lead_id = ? AND e.kind = ? AND e.user_id = ? AND e.created_at = ? ORDER BY e.id DESC LIMIT 1)`;
const eventJob = (user: SessionUser, leadId: number, kind: string, nowIso: string): Sql => ({ sql: EVENT_JOB, args: [leadId, kind, user.id, nowIso] });

/** A new backlog job for the booking: tell the other admins. Goes after the job's `created` event. */
export function newBookingNotes(user: SessionUser, leadId: number, date: string, nowIso: string): Sql[] {
  const job = eventJob(user, leadId, "created", nowIso);
  return [toAdmins({
    kind: "booking",
    title: { sql: `(SELECT ? || ' booked a ' || ? || ' for ' || ${LEAD_NAME} || ' (' || ? || ')' FROM leads l WHERE l.id = ?)`, args: [user.name, SERVICE, dayDate(date), leadId] },
    href: { sql: `'/admin/schedule?job=' || ${job.sql}`, args: job.args },
  }, { sql: `${job.sql} IS NOT NULL`, args: job.args }, nowIso, user.id)];
}

/**
 * A re-book that moved an open job. Goes right after the `rebooked` event and before the UPDATE, so the job still holds
 * its old status and date.
 */
export function rebookNotes(user: SessionUser, leadId: number, date: string, nowIso: string): Sql[] {
  const job = eventJob(user, leadId, "rebooked", nowIso);
  const jobWhere = { sql: `${job.sql} IS NOT NULL`, args: job.args };
  const moved = toAdmins({
    kind: "booking",
    title: { sql: `(SELECT ? || ' moved ' || ${LEAD_NAME} || '''s ' || ? || ' to ' || ? ||
                          CASE WHEN (SELECT status FROM jobs WHERE id = ${job.sql}) = 'assigned' THEN ' (back in the backlog)' ELSE '' END
                      FROM leads l WHERE l.id = ?)`, args: [user.name, SERVICE, dayDate(date), ...job.args, leadId] },
    href: { sql: `'/admin/schedule?job=' || ${job.sql}`, args: job.args },
  }, jobWhere, nowIso, user.id);
  const dateChanged = { sql: `${jobWhere.sql} AND (SELECT source = 'booking' AND scheduled_date != ? FROM jobs WHERE id = ${job.sql})`, args: [...job.args, date, ...job.args] };
  const owner = toUser({ sql: "SELECT owner_id FROM leads WHERE id = ?", args: [leadId] }, {
    kind: "booked_job_changed",
    title: { sql: `(SELECT ? || ' moved ' || ${LEAD_NAME} || '''s ' || ? || ' to ' || ? FROM leads l WHERE l.id = ?)`, args: [user.name, SERVICE, dayDate(date), leadId] },
    href: text(`/leads/${leadId}`),
  }, dateChanged, nowIso, user.id);
  return [moved, owner];
}

/**
 * Do-not-call: every open job on this lead, or on a lead now do-not-call that shares one of its phones, gets one note
 * per admin. Goes after SPREAD_DNC; the dedupe key keeps a repeat (or the daily sweep) from adding another.
 */
export function dncOpenJobNotes(user: SessionUser, leadId: number, nowIso: string): Sql[] {
  const logged = "EXISTS (SELECT 1 FROM calls WHERE lead_id = ? AND user_id = ? AND created_at = ? AND outcome = 'dnc')";
  return [toAdminsPerRow({
    kind: "dnc_open_job",
    title: { sql: `${LEAD_NAME} || ' is do-not-call but has an open job'`, args: [] },
    href: { sql: "'/admin/schedule?job=' || j.id", args: [] },
    dedupeKey: { sql: "'dnc_open_job:' || j.id", args: [] },
    from: { sql: "leads l JOIN jobs j ON j.lead_id = l.id", args: [] },
  }, { sql: `j.status IN ('backlog','assigned') AND l.dnc = 1 AND ${logged} AND (l.id = ? OR ${sharesPhoneWith("l")})`,
    args: [leadId, user.id, nowIso, leadId, leadId] }, nowIso, user.id)];
}
