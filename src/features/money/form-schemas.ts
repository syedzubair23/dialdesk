import config from "@config";
import { z } from "zod";
import { checkDoneDate } from "@/features/jobs/rules";
import { dateField, noteField, priceField } from "@/features/jobs/schema";
import { CORRECTION_NOTE, checkAmount, checkReceivedDate } from "./rules";
import { METHODS, RECEIPT_TYPES, paymentSchema, type Method } from "./schema";

/** What the money forms hold (text from inputs); every rule comes from schema.ts and rules.ts. */
export const OFFICE = "office";
export const METHOD_LABELS: Record<Method, string> = Object.fromEntries(config.payments.methods.map((m) => [m.value, m.label]));

const pickDate = z.string().min(1, "Pick a date").pipe(dateField);
const method = z.string().min(1, "Pick how it was paid").pipe(paymentSchema.shape.method);
const collector = z.string().min(1, "Pick who collected it");
const isPhoto = (v: unknown) => v == null || (typeof File !== "undefined" && v instanceof File && (RECEIPT_TYPES as readonly string[]).includes(v.type));
/** The picked photo, not yet uploaded; the server only ever sees its pathname. */
const receipt = z.custom<File | null>(isPhoto, "Pick a JPG, PNG or WebP photo").optional();

export const paymentFormSchema = (today: string) => z.object({
  amount: z.string().trim().min(1, "Enter an amount"), correction: z.boolean(), method, collectedBy: collector,
  receivedDate: pickDate, note: noteField, receipt,
}).superRefine((v, ctx) => {
  const signed = Number(v.amount) * (v.correction ? -1 : 1);
  const amountError = checkAmount(signed, v.note);
  if (amountError) ctx.addIssue({ code: "custom", path: [amountError === CORRECTION_NOTE ? "note" : "amount"], message: amountError });
  const dateError = checkReceivedDate(v.receivedDate, today);
  if (dateError) ctx.addIssue({ code: "custom", path: ["receivedDate"], message: dateError });
});

/** Mark done, with an optional payment taken the same day. */
export const donePaymentFormSchema = (today: string, scheduled: string) => z.object({
  doneDate: pickDate, receive: z.boolean(), amount: z.string().trim(), method: z.string(), collectedBy: z.string(), receipt,
}).superRefine((v, ctx) => {
  const late = checkDoneDate(v.doneDate, scheduled, today);
  if (late) ctx.addIssue({ code: "custom", path: ["doneDate"], message: late });
  if (!v.receive) return;
  const amountError = v.amount === "" ? "Enter an amount" : checkAmount(Number(v.amount));
  if (amountError) ctx.addIssue({ code: "custom", path: ["amount"], message: amountError });
  if (!(METHODS as readonly string[]).includes(v.method)) ctx.addIssue({ code: "custom", path: ["method"], message: "Pick how it was paid" });
});

export const priceFormSchema = z.object({
  price: z.string().trim().transform((s) => (s === "" ? null : Number(s))).pipe(priceField),
});

/** The text a form holds, as the payment the server action takes. */
export function paymentInput(v: { amount: string; correction?: boolean; method: string; collectedBy: string; receivedDate: string; note?: string },
  leadId: number, jobId: number | null) {
  return { leadId, jobId, amount: Number(v.amount) * (v.correction ? -1 : 1), method: v.method as Method,
    collectedByWorkerId: v.collectedBy === OFFICE ? null : Number(v.collectedBy), receivedDate: v.receivedDate, note: v.note || undefined };
}
