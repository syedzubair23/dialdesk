import "server-only";
import { db } from "@/lib/db";
import { isRealDate, localDate } from "@/lib/dates";
import type { SessionUser } from "@/lib/guard-core";
import { localNowHHMM } from "@/lib/time";
import { OPEN_JOB, PAST, STALE, assignedDetail, busyMessage, checkCrew, freeArgs, freeGuard, leadBlocker, type Crew } from "./write-guard";

export type CreateAssignedInput = { leadId: number; date: string; startTime: string; durationMinutes: number; slotId: number | null;
  leadWorkerId: number; helperIds: number[]; helpersNeeded: number; price: number | null; allowOffDay?: boolean };

const fail = (error: string) => ({ ok: false as const, error });

/** The job this write inserted: a lead has at most one open job, so lead + timestamp + author pick it out. */
const NEW_JOB = "FROM jobs WHERE lead_id = ? AND created_at = ? AND created_by = ? AND status = 'assigned' AND version = 0";

/**
 * A new job booked straight onto the calendar, in one batch: the INSERT is guarded (lead exists, not do-not-call, no open
 * job, crew free at that time) and the crew and events are written only if it applied.
 */
export async function createAssignedJob(user: SessionUser, input: CreateAssignedInput, now = new Date()): Promise<{ ok: true; id: number } | { ok: false; error: string }> {
  const { leadId, date, startTime, durationMinutes, slotId, leadWorkerId } = input;
  if (!isRealDate(date) || date < localDate(now)) return fail(PAST);
  const blocked = await leadBlocker(leadId);
  if (blocked) return fail(blocked);
  const crew: Crew = { date, startTime, durationMinutes, slotId, leadWorkerId, helperIds: [...new Set(input.helperIds)] };
  const { error, offDay } = await checkCrew(crew, 0, localDate(now), localNowHHMM(now), input.allowOffDay ?? false);
  if (error) return fail(error);
  const at = now.toISOString();
  const mine = [leadId, at, user.id];
  const put = (worker: number, role: string) => ({
    sql: `INSERT INTO job_workers (job_id, worker_id, role) SELECT id, ?, ? ${NEW_JOB}`, args: [worker, role, ...mine] });
  const event = (kind: string, detail: Record<string, unknown>) => ({
    sql: `INSERT INTO job_events (job_id, user_id, kind, detail, created_at) SELECT id, ?, ?, ?, ? ${NEW_JOB}`,
    args: [user.id, kind, JSON.stringify(detail), at, ...mine] });
  const [insert] = await db().batch([
    { sql: `INSERT INTO jobs (lead_id, scheduled_date, start_time, duration_minutes, slot_id, status, lead_worker_id, helpers_needed,
               price, source, created_by, created_at, updated_at)
             SELECT id, ?, ?, ?, ?, 'assigned', ?, ?, ?, 'manual', ?, ?, ? FROM leads
              WHERE id = ? AND dnc = 0 AND NOT EXISTS (${OPEN_JOB}) AND ${freeGuard(1 + crew.helperIds.length)}`,
      args: [date, startTime, durationMinutes, slotId, leadWorkerId, input.helpersNeeded, input.price, user.id, at, at,
        leadId, leadId, ...freeArgs(crew, 0)] },
    put(leadWorkerId, "lead"), ...crew.helperIds.map((h) => put(h, "helper")),
    event("created", { source: "manual" }),
    event("assigned", assignedDetail(crew, offDay)),
  ], "immediate");
  if (Number(insert.rowsAffected) === 1) return { ok: true, id: Number(insert.lastInsertRowid) };
  return fail((await leadBlocker(leadId)) ?? (await busyMessage(crew, 0)) ?? STALE);
}
