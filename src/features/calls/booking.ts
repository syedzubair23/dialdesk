import type { SessionUser } from "@/lib/guard-core";
import { newBookingNotes, rebookNotes } from "./outcome-notes";

type Statement = { sql: string; args: (string | number | null)[] };

/** A start time the caller agreed with the customer; the job still waits in the backlog until a crew is assigned. */
export type BookedTime = { startTime: string; durationMinutes: number };

// Every job statement runs only if this call's row exists, i.e. the lead update in the same batch applied.
const LOGGED = "EXISTS (SELECT 1 FROM calls WHERE lead_id = ? AND user_id = ? AND created_at = ? AND outcome = 'booked')";
const OPEN = "lead_id = ? AND status IN ('backlog','assigned')";
// The open job's date, (given) slot or (given) time differs from the booking.
const MOVES = `(scheduled_date != ? OR (? IS NOT NULL AND slot_id IS NOT ?)
  OR (? IS NOT NULL AND (start_time IS NOT ? OR duration_minutes != ?)))`;

/**
 * What a Booked outcome does to the lead's service job: move the open one, or create a backlog one. A move without a time
 * leaves the job untimed; an assigned job that moves falls back to the backlog.
 */
export function bookingStatements(user: SessionUser, leadId: number, date: string, slotId: number | null, time: BookedTime | null,
  nowIso: string, defaultDuration: number): Statement[] {
  const logged = [leadId, user.id, nowIso];
  const start = time?.startTime ?? null;
  const duration = time?.durationMinutes ?? null;
  const moves = [date, slotId, slotId, start, start, duration];
  return [
    { // the event is written first, while the row still holds the old date, slot and time
      sql: `INSERT INTO job_events (job_id, user_id, kind, detail, created_at)
            SELECT id, ?, 'rebooked', json_object('by', 'caller',
                     'from', json_object('date', scheduled_date, 'slotId', slot_id, 'startTime', start_time),
                     'to', json_object('date', ?, 'slotId', COALESCE(?, slot_id), 'startTime', ?)), ?
              FROM jobs WHERE ${OPEN} AND ${MOVES} AND ${LOGGED}`,
      args: [user.id, date, slotId, start, nowIso, leadId, ...moves, ...logged],
    },
    ...rebookNotes(user, leadId, date, nowIso), // before the UPDATE: the job still holds its old status and date
    {
      sql: `UPDATE jobs SET scheduled_date = ?, slot_id = COALESCE(?, slot_id), confirmed_at = ?,
                   start_time = CASE WHEN ? IS NOT NULL THEN ? WHEN ${MOVES} THEN NULL ELSE start_time END,
                   duration_minutes = COALESCE(?, duration_minutes),
                   status = CASE WHEN status = 'assigned' AND ${MOVES} THEN 'backlog' ELSE status END,
                   lead_worker_id = CASE WHEN status = 'assigned' AND ${MOVES} THEN NULL ELSE lead_worker_id END,
                   version = version + 1, updated_at = ?
             WHERE ${OPEN} AND ${LOGGED}`,
      args: [date, slotId, nowIso, start, start, ...moves, duration, ...moves, ...moves, nowIso, leadId, ...logged],
    },
    { // a job this write just sent back to backlog has no crew
      sql: `DELETE FROM job_workers WHERE ${LOGGED}
              AND job_id IN (SELECT id FROM jobs WHERE lead_id = ? AND status = 'backlog' AND lead_worker_id IS NULL AND updated_at = ?)`,
      args: [...logged, leadId, nowIso],
    },
    {
      sql: `INSERT INTO jobs (lead_id, scheduled_date, slot_id, start_time, duration_minutes, status, source, created_by, confirmed_at,
              created_at, updated_at)
            SELECT ?, ?, ?, ?, COALESCE(?, ${defaultDuration}), 'backlog', 'booking', ?, ?, ?, ?
             WHERE ${LOGGED} AND NOT EXISTS (SELECT 1 FROM jobs WHERE ${OPEN})`,
      args: [leadId, date, slotId, start, duration, user.id, nowIso, nowIso, nowIso, ...logged, leadId],
    },
    {
      sql: `INSERT INTO job_events (job_id, user_id, kind, detail, created_at)
            SELECT id, ?, 'created', '{"source":"booking"}', ? FROM jobs
             WHERE lead_id = ? AND source = 'booking' AND created_by = ? AND created_at = ? AND version = 0 AND ${LOGGED}`,
      args: [user.id, nowIso, leadId, user.id, nowIso, ...logged],
    },
    ...newBookingNotes(user, leadId, date, nowIso),
  ];
}
