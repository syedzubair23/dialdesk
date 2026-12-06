import "server-only";
import { db } from "@/lib/db";
import { localDate } from "@/lib/dates";
import type { SessionUser } from "@/lib/guard-core";
import type { Result } from "@/lib/result";
import { BAD_RECEIPT, METHODS, RECEIPT_PATH, RECEIPT_TAKEN, type Method } from "./schema";
import { NO_WORKER, checkAmount, checkPayment, checkReceivedDate, holdingError } from "./rules";
import { HOLDING_OF } from "./sql";

export const NO_LEAD = "This lead no longer exists";
const STALE = "This changed. Reload to see the latest.";

export type PaymentInput = { leadId: number; jobId?: number | null; amount: number; method: Method;
  collectedByWorkerId?: number | null; receivedDate: string; note?: string | null; receiptPath?: string | null };
export type HandoverInput = { workerId: number; amount: number; receivedDate: string; note?: string | null };

const cleanNote = (note?: string | null) => note?.trim() || null;

/** Why this payment can't be recorded right now, read fresh from the database; null when it can. */
async function paymentRefusal(p: PaymentInput, today: string): Promise<string | null> {
  if (!METHODS.includes(p.method)) return "Pick how it was paid";
  if (p.receiptPath != null && (p.receiptPath.length > 300 || !RECEIPT_PATH.test(p.receiptPath))) return BAD_RECEIPT;
  const [job, crew, worker] = await Promise.all([
    p.jobId == null ? null : db().get("SELECT lead_id FROM jobs WHERE id = ?", [p.jobId]),
    p.jobId == null ? [] : db().all("SELECT worker_id FROM job_workers WHERE job_id = ?", [p.jobId]),
    p.collectedByWorkerId == null ? null : db().get("SELECT 1 AS x FROM workers WHERE id = ?", [p.collectedByWorkerId]),
  ]);
  const error = checkPayment(p, { today, jobLeadId: job ? Number(job.lead_id) : null,
    jobWorkers: crew.map((r) => Number(r.worker_id)), workerExists: Boolean(worker) });
  if (error) return error;
  return (await db().get("SELECT 1 AS x FROM leads WHERE id = ?", [p.leadId])) ? null : NO_LEAD;
}

// The insert re-checks lead, job and collector in the same statement, so a crew change between check and write can't slip through.
const INSERT_PAYMENT = `INSERT INTO payments (job_id, lead_id, amount, method, collected_by_worker_id, received_date, note, created_by, created_at, receipt_path)
  SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10
   WHERE EXISTS (SELECT 1 FROM leads WHERE id = ?2)
     AND (?1 IS NULL OR EXISTS (SELECT 1 FROM jobs WHERE id = ?1 AND lead_id = ?2))
     AND (?5 IS NULL OR (?1 IS NULL AND EXISTS (SELECT 1 FROM workers WHERE id = ?5))
          OR EXISTS (SELECT 1 FROM job_workers WHERE job_id = ?1 AND worker_id = ?5))`;

/** Append-only: payments are never edited or deleted; a correction is a negative payment with a note. DNC customers may still pay. */
export async function recordPayment(user: SessionUser, p: PaymentInput, now = new Date()): Promise<Result> {
  const today = localDate(now);
  const refused = await paymentRefusal(p, today);
  if (refused) return { ok: false, error: refused };
  const insert = { sql: INSERT_PAYMENT, args: [p.jobId ?? null, p.leadId, p.amount, p.method,
    p.collectedByWorkerId ?? null, p.receivedDate, cleanNote(p.note), user.id, now.toISOString(), p.receiptPath ?? null] };
  const r = await db().batch([insert], "immediate").then(([x]) => x, (e: unknown) => {
    // ux_payments_receipt: one photo belongs to one payment.
    if (/UNIQUE[^]*payments\.receipt_path/.test(String(e instanceof Error ? e.message : e))) return null;
    throw e;
  });
  if (r === null) return { ok: false, error: RECEIPT_TAKEN };
  if (Number(r.rowsAffected) === 1) return { ok: true };
  return { ok: false, error: (await paymentRefusal(p, today)) ?? STALE };
}

const INSERT_HANDOVER = `INSERT INTO handovers (worker_id, amount, received_by, received_date, note, created_at)
  SELECT ?, ?, ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM workers WHERE id = ?) AND (? = 1 OR ? <= ${HOLDING_OF})`;

/** Cash a worker gave the office. More than the worker holds is allowed only with a note. Append-only. */
export async function recordHandover(user: SessionUser, h: HandoverInput, now = new Date()): Promise<Result> {
  const note = cleanNote(h.note);
  const error = checkAmount(h.amount, note) ?? checkReceivedDate(h.receivedDate, localDate(now));
  if (error) return { ok: false, error };
  const [r] = await db().batch([{ sql: INSERT_HANDOVER, args: [h.workerId, h.amount, user.id, h.receivedDate, note,
    now.toISOString(), h.workerId, note ? 1 : 0, h.amount, h.workerId, h.workerId] }], "immediate");
  if (Number(r.rowsAffected) === 1) return { ok: true };
  const worker = await db().get(`SELECT name, ${HOLDING_OF} AS holding FROM workers WHERE id = ?`, [h.workerId, h.workerId, h.workerId]);
  if (!worker) return { ok: false, error: NO_WORKER };
  return { ok: false, error: holdingError(String(worker.name), Number(worker.holding)) };
}
