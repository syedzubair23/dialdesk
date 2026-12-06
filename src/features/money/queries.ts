import "server-only";
import { db } from "@/lib/db";
import { paymentState, type PaymentState } from "./rules";
import type { Method } from "./schema";
import { BALANCES_SQL, HOLDINGS_SQL } from "./sql";

export type Payment = { id: number; jobId: number | null; leadId: number; leadName: string | null; amount: number; method: Method;
  collectedByWorkerId: number | null; workerName: string | null; receivedDate: string; note: string | null; createdBy: string; createdAt: string;
  /** Whether a receipt photo is stored; the path itself stays on the server. */ hasReceipt: boolean };
export type WorkerHolding = { workerId: number; name: string; collected: number; handedOver: number; holding: number };
export type CustomerBalance = { leadId: number; name: string; charged: number; paid: number; balance: number };

export async function workerHoldings(): Promise<WorkerHolding[]> {
  return (await db().all(HOLDINGS_SQL)).map((r) => {
    const collected = Number(r.collected);
    const handedOver = Number(r.handed_over);
    return { workerId: Number(r.id), name: String(r.name), collected, handedOver, holding: collected - handedOver };
  });
}

/** Customers with any charge or payment; balance > 0 owes, < 0 in credit. Biggest debts first. */
export async function customerBalances(opts: { owingOnly: boolean }): Promise<CustomerBalance[]> {
  return (await db().all(BALANCES_SQL, [opts.owingOnly ? 1 : 0])).map((r) => {
    const charged = Number(r.charged);
    const paid = Number(r.paid);
    return { leadId: Number(r.lead_id), name: String(r.name ?? ""), charged, paid, balance: charged - paid };
  });
}

/** One customer's charged (done job prices), paid and balance; zeros when they have neither. */
export async function leadBalance(leadId: number): Promise<CustomerBalance> {
  const row = await db().get(
    `SELECT (SELECT COALESCE(SUM(COALESCE(price, 0)), 0) FROM jobs WHERE lead_id = ?1 AND status = 'done') AS charged,
            (SELECT COALESCE(SUM(amount), 0) FROM payments WHERE lead_id = ?1) AS paid`, [leadId]);
  const charged = Number(row?.charged ?? 0);
  const paid = Number(row?.paid ?? 0);
  return { leadId, name: "", charged, paid, balance: charged - paid };
}

/** Null when the job no longer exists. */
export async function jobPaymentState(jobId: number): Promise<{ price: number | null; paid: number; state: PaymentState } | null> {
  const row = await db().get(
    "SELECT price, (SELECT COALESCE(SUM(amount), 0) FROM payments WHERE job_id = j.id) AS paid FROM jobs j WHERE id = ?", [jobId]);
  if (!row) return null;
  const price = row.price == null ? null : Number(row.price);
  const paid = Number(row.paid);
  return { price, paid, state: paymentState(price, paid) };
}

/** Newest first (received date, then entry order), at most `limit` (default and cap 200); with no filter, the latest payments overall. */
export async function paymentsFor(filter: { leadId?: number; workerId?: number; jobId?: number; limit?: number }): Promise<Payment[]> {
  const where: string[] = [];
  const args: number[] = [];
  const limit = Math.min(Math.max(1, Math.trunc(filter.limit ?? 200)), 200);
  if (filter.leadId !== undefined) { where.push("p.lead_id = ?"); args.push(filter.leadId); }
  if (filter.workerId !== undefined) { where.push("p.collected_by_worker_id = ?"); args.push(filter.workerId); }
  if (filter.jobId !== undefined) { where.push("p.job_id = ?"); args.push(filter.jobId); }
  const rows = await db().all(
    `SELECT p.*, l.name AS lead_name, w.name AS worker_name FROM payments p
       JOIN leads l ON l.id = p.lead_id LEFT JOIN workers w ON w.id = p.collected_by_worker_id
      ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY p.received_date DESC, p.id DESC LIMIT ${limit}`, args);
  return rows.map(toPayment);
}

/** Money received from `from` up to but not including `to` (team-time-zone dates), positive payments only; corrections are left out. */
export async function collectedBetween(from: string, to: string): Promise<number> {
  const row = await db().get("SELECT COALESCE(SUM(amount), 0) AS total FROM payments WHERE received_date >= ? AND received_date < ? AND amount > 0", [from, to]);
  return Number(row?.total ?? 0);
}

/** The stored receipt pathname of a payment, or null when it has none (or doesn't exist). */
export async function receiptPathOf(paymentId: number): Promise<string | null> {
  const row = await db().get("SELECT receipt_path FROM payments WHERE id = ?", [paymentId]);
  return row?.receipt_path == null ? null : String(row.receipt_path);
}

const orNull = <T>(v: unknown, f: (x: unknown) => T): T | null => (v == null ? null : f(v));

function toPayment(r: Record<string, unknown>): Payment {
  return {
    id: Number(r.id), jobId: orNull(r.job_id, Number), leadId: Number(r.lead_id), leadName: orNull(r.lead_name, String),
    amount: Number(r.amount), method: String(r.method) as Method, collectedByWorkerId: orNull(r.collected_by_worker_id, Number),
    workerName: orNull(r.worker_name, String), receivedDate: String(r.received_date), note: orNull(r.note, String),
    createdBy: String(r.created_by), createdAt: String(r.created_at), hasReceipt: r.receipt_path != null,
  };
}
