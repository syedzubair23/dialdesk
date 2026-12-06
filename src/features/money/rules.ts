import { isRealDate } from "@/lib/dates";
import { formatMoney } from "@/lib/format";

export const MAX_AMOUNT = 10_000_000;
export const BAD_DATE = "That date does not exist";
export const FUTURE = "Date can't be in the future";
export const OTHER_LEAD = "That job belongs to another customer";
export const NO_JOB = "This job no longer exists";
export const CORRECTION_NOTE = "Add a note explaining the correction";
export const NOT_ON_JOB = "That worker wasn't on this job";
export const NO_WORKER = "That worker no longer exists";

export type PaymentState = "unpriced" | "unpaid" | "part" | "paid" | "credit";

/** Amounts are non-zero whole money units up to 10,000,000 either way; a negative one is a correction and needs a note. */
export function checkAmount(amount: number, note?: string | null): string | null {
  if (!Number.isInteger(amount) || amount === 0) return "Enter an amount";
  if (Math.abs(amount) > MAX_AMOUNT) return "That amount looks wrong";
  if (amount < 0 && !note?.trim()) return CORRECTION_NOTE;
  return null;
}

/** A received date is a real calendar date no later than today (team time zone). */
export function checkReceivedDate(date: string, today: string): string | null {
  if (!isRealDate(date)) return BAD_DATE;
  return date > today ? FUTURE : null;
}

export type PaymentDraft = { leadId: number; jobId?: number | null; amount: number; receivedDate: string;
  collectedByWorkerId?: number | null; note?: string | null };

/**
 * What the database said about the draft: the lead of `jobId` (null when there is no job or it is gone),
 * the workers on that job, and whether the collector exists at all (active or not).
 */
export type PaymentContext = { today: string; jobLeadId: number | null; jobWorkers: number[]; workerExists: boolean };

/** First failing rule wins: amount, correction note, date, job's customer, collector. */
export function checkPayment(p: PaymentDraft, ctx: PaymentContext): string | null {
  const error = checkAmount(p.amount, p.note) ?? checkReceivedDate(p.receivedDate, ctx.today);
  if (error) return error;
  const hasJob = p.jobId != null;
  if (hasJob && ctx.jobLeadId == null) return NO_JOB;
  if (hasJob && ctx.jobLeadId !== p.leadId) return OTHER_LEAD;
  if (p.collectedByWorkerId == null) return null;
  if (hasJob) return ctx.jobWorkers.includes(p.collectedByWorkerId) ? null : NOT_ON_JOB;
  return ctx.workerExists ? null : NO_WORKER;
}

/** A job is paid once payments reach its price; more than the price is credit. */
export function paymentState(price: number | null, paid: number): PaymentState {
  if (price == null) return "unpriced";
  if (paid > price) return "credit";
  if (paid >= price) return "paid";
  return paid > 0 ? "part" : "unpaid";
}

export function holdingError(name: string, holding: number): string {
  return `${name} only holds ${formatMoney(Math.max(0, holding))}. Add a note to record more.`;
}
