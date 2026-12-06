import "server-only";
import { db } from "@/lib/db";
import type { SessionUser } from "@/lib/guard-core";
import type { Result } from "@/lib/result";
import { APPLIED, type Guard } from "./events";
import { getJob } from "./reads";
import { bump, precheck, settle } from "./write-guard";

/** A plan-made next job nobody has touched yet: still waiting, never edited, never confirmed, no payment on it. */
const UNTOUCHED = `EXISTS (SELECT 1 FROM jobs nj WHERE nj.id = ? AND nj.status = 'backlog' AND nj.version = 0 AND nj.confirmed_at IS NULL
  AND NOT EXISTS (SELECT 1 FROM payments p WHERE p.job_id = nj.id))`;

/** True when this batch's restore UPDATE applied (args: leadId, at). */
const RESTORED = "EXISTS (SELECT 1 FROM service_plans WHERE lead_id = ? AND updated_at = ?)";

type DoneDetail = { prevLastService?: string | null; prevNextDue?: string | null; prevSnoozed?: string | null; nextJobId?: number | null };

/**
 * Take back the latest Done: the job returns to 'assigned'. The plan gets the dates it had before only if nothing changed it
 * since (else `planKept`), and the next job that Done booked is removed if untouched (else `keptNextJob`). Payments stay.
 */
export async function undoJobDone(user: SessionUser, input: { jobId: number; version: number }, now = new Date()):
  Promise<Result & { keptNextJob?: boolean; planKept?: boolean }> {
  const { jobId, version } = input;
  const job = await getJob(jobId);
  const pre = precheck(job, version, "undo_done");
  if (pre || !job) return { ok: false, error: pre ?? "" };
  // The job's version guard makes this read safe: a newer Done would have bumped the version.
  const row = await db().get(`SELECT detail, created_at FROM job_events WHERE job_id = ? AND kind = 'done'
    ORDER BY id DESC LIMIT 1`, [jobId]);
  const detail = parse(row?.detail);
  const hasPlanDates = detail !== null && "prevNextDue" in detail;
  const nextJobId = typeof detail?.nextJobId === "number" ? detail.nextJobId : null;
  const at = now.toISOString();
  const guard: Guard = [jobId, version + 1, at];
  // Restore only a plan nothing touched since that Done (its write stamped the plan with the Done's timestamp).
  const restore = hasPlanDates && detail ? [{
    sql: `UPDATE service_plans SET last_service_date = ?, next_due_date = ?, snoozed_until = ?, version = version + 1, updated_at = ?
           WHERE lead_id = ? AND updated_at = ? AND ${APPLIED}`,
    args: [detail.prevLastService ?? null, detail.prevNextDue ?? null, detail.prevSnoozed ?? null, at, job.lead_id,
      String(row?.created_at), ...guard],
  }] : [];
  // The event is written before the delete so removedNextJob reflects exactly what the delete will match.
  const removable = nextJobId === null ? "0" : UNTOUCHED;
  const removeArgs = nextJobId === null ? [] : [nextJobId];
  const remove = nextJobId === null ? [] : [
    { sql: `DELETE FROM job_events WHERE job_id = ? AND ${UNTOUCHED} AND ${APPLIED}`, args: [nextJobId, nextJobId, ...guard] },
    { sql: `DELETE FROM jobs WHERE id = ? AND ${UNTOUCHED} AND ${APPLIED}`, args: [nextJobId, nextJobId, ...guard] },
  ];
  await db().batch([
    { sql: bump("status = 'assigned', done_date = NULL, done_at = NULL", "undo_done"), args: [at, jobId, version] },
    ...restore,
    { sql: `INSERT INTO job_events (job_id, user_id, kind, detail, created_at)
             SELECT ?, ?, 'undo_done', json_object('restoredPlan', json(CASE WHEN ${RESTORED} THEN 'true' ELSE 'false' END),
               'removedNextJob', json(CASE WHEN ${removable} THEN 'true' ELSE 'false' END)), ?
             WHERE ${APPLIED}`,
      args: [jobId, user.id, job.lead_id, at, ...removeArgs, at, ...guard] },
    ...remove,
  ], "immediate");
  const result = await settle(jobId, version, at, "undo_done");
  if (!result.ok) return result;
  const plan = hasPlanDates ? await db().get("SELECT updated_at FROM service_plans WHERE lead_id = ?", [job.lead_id]) : null;
  const kept = nextJobId === null ? null : await db().get("SELECT 1 AS x FROM jobs WHERE id = ?", [nextJobId]);
  return { ok: true, ...(kept ? { keptNextJob: true } : {}), ...(hasPlanDates && plan?.updated_at !== at ? { planKept: true } : {}) };
}

function parse(value: unknown): DoneDetail | null {
  try {
    const parsed = JSON.parse(String(value));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}
