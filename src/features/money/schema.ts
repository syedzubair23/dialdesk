import config from "@config";
import { z } from "zod";
import { dateField, priceField } from "@/features/jobs/schema";

/** Payment method keys from dialdesk.config.ts (a non-empty tuple, so it works with z.enum). */
export const METHODS = config.payments.methods.map((m) => m.value) as [string, ...string[]];
export type Method = string;

const id = z.number().int().positive();
const note = z.string().trim().max(500, "Keep the note under 500 characters").optional();
// Amount rules (non-zero, size, correction note) live in rules.ts so the messages stay in one place.
const amount = z.number({ error: "Enter an amount" });

export const RECEIPT_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const BAD_RECEIPT = "That receipt photo can't be used";
/** A private Blob pathname as uploads create it: receipts/<uuid>[-<Blob's random suffix>].<ext>. Never a URL. */
export const RECEIPT_PATH = /^receipts\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(?:-[A-Za-z0-9_-]{1,64})?\.(?:jpg|png|webp)$/;
export const RECEIPT_TAKEN = "This photo is already attached to another payment";
const receiptPath = z.string().max(300, BAD_RECEIPT).regex(RECEIPT_PATH, BAD_RECEIPT).nullable().optional();

export const paymentSchema = z.object({
  leadId: id, jobId: id.nullable().optional(), amount, method: z.enum(METHODS, { error: "Pick how it was paid" }),
  collectedByWorkerId: id.nullable().optional(), receivedDate: dateField, note, receiptPath,
});
export const handoverSchema = z.object({ workerId: id, amount, receivedDate: dateField, note });
export const priceSchema = z.object({ jobId: id, version: z.number().int().min(0), price: priceField });
