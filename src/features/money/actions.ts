"use server";
import { formatMoney } from "@/lib/format";
import { revalidatePath } from "next/cache";
import type { ZodType } from "zod";
import { requireAdmin } from "@/lib/guard";
import type { SessionUser } from "@/lib/guard-core";
import { rateLimit } from "@/lib/rate-limit";
import { logError } from "@/lib/redact";
import type { Result } from "@/lib/result";
import { BAD_DATE } from "./rules";
import { BAD_RECEIPT, RECEIPT_TAKEN, handoverSchema, paymentSchema, priceSchema } from "./schema";
import { recordHandover, recordPayment } from "./record";
import { setJobPrice } from "./price";

const BAD_INPUT = "Check the details";
// Messages written for people; anything else from Zod ("expected number") becomes the generic one.
const FRIENDLY = ["Pick how it was paid", "Enter an amount", "Enter a price of 0 or more", `The price can't be above ${formatMoney(10_000_000)}`,
  "Keep the note under 500 characters", "Pick a date", BAD_RECEIPT, RECEIPT_TAKEN];

/** Admin guard, rate limit, validation, then the query; revalidates only on success. */
async function run<T>(name: string, schema: ZodType<T>, raw: unknown, query: (user: SessionUser, input: T) => Promise<Result>): Promise<Result> {
  const user = await requireAdmin();
  if (!(await rateLimit(`money:${user.id}`, 60, 60_000))) return { ok: false, error: "Too many actions. Wait a minute." };
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const messages = parsed.error.issues.map((i) => i.message);
    return { ok: false, error: messages.includes(BAD_DATE) ? BAD_DATE : FRIENDLY.find((m) => messages.includes(m)) ?? BAD_INPUT };
  }
  try {
    const result = await query(user, parsed.data);
    if (result.ok) revalidatePath("/", "layout");
    return result;
  } catch (e) {
    logError(name, e);
    return { ok: false, error: "Something went wrong" };
  }
}

export async function recordPaymentAction(raw: unknown): Promise<Result> {
  return run("recordPayment", paymentSchema, raw, (u, i) => recordPayment(u, i));
}
export async function recordHandoverAction(raw: unknown): Promise<Result> {
  return run("recordHandover", handoverSchema, raw, (u, i) => recordHandover(u, i));
}
export async function setJobPriceAction(raw: unknown): Promise<Result> {
  return run("setJobPrice", priceSchema, raw, (u, i) => setJobPrice(u, i));
}
