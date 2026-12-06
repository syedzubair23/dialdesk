import { SERVICE } from "@/lib/labels";
import { APPLIED, type Guard } from "./events";
import { dayDate } from "./slip";
import { toUser, type Sql } from "@/features/notifications/write";

export type BookedChange = { kind: "cancelled"; reason: string } | { kind: "moved"; date: string; startTime: string | null };

const LEAD_ID = "(SELECT lead_id FROM jobs WHERE id = ?)";

/**
 * The lead's owner hears that a booked job was cancelled or moved. Goes after the guarded UPDATE in the same batch; it
 * holds only if that write applied and the job came from a booking (plan jobs stay quiet).
 */
export function bookedJobChanged(jobId: number, change: BookedChange, guard: Guard, at: string, actorId: string): Sql {
  const what = change.kind === "cancelled"
    ? { sql: "' ' || ? || ' was cancelled (' || ? || ')'", args: [SERVICE, change.reason] }
    : { sql: "' ' || ? || ' moved to ' || ?", args: [SERVICE, dayDate(change.date) + (change.startTime ? `, ${change.startTime}` : "")] };
  return toUser({ sql: `SELECT owner_id FROM leads WHERE id = ${LEAD_ID}`, args: [jobId] }, {
    kind: "booked_job_changed",
    title: { sql: `(SELECT COALESCE(l.name, 'Lead ' || l.id) || '''s' || ${what.sql} FROM leads l WHERE l.id = ${LEAD_ID})`, args: [...what.args, jobId] },
    href: { sql: `'/leads/' || ${LEAD_ID}`, args: [jobId] },
  }, { sql: `${APPLIED} AND (SELECT source FROM jobs WHERE id = ?) = 'booking'`, args: [...guard, jobId] }, at, actorId);
}

