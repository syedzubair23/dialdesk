import "server-only";
import { db } from "@/lib/db";
import type { SessionUser } from "@/lib/guard-core";
import type { Result } from "@/lib/result";
import { eventStatement, type Guard } from "@/features/jobs/events";
import { getJob } from "@/features/jobs/reads";
import { priceField } from "@/features/jobs/schema";
import { bump, precheck, settle } from "@/features/jobs/write-guard";

/** Set or clear a job's price (any status but cancelled) under its version; logs price_changed {from, to}. */
export async function setJobPrice(user: SessionUser, input: { jobId: number; version: number; price: number | null }, now = new Date()): Promise<Result> {
  const { jobId, version, price } = input;
  const parsed = priceField.safeParse(price);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the price" };
  const job = await getJob(jobId);
  const pre = precheck(job, version, "price");
  if (pre || !job) return { ok: false, error: pre ?? "" };
  if (job.price === price) return { ok: true };
  const at = now.toISOString();
  const guard: Guard = [jobId, version + 1, at];
  await db().batch([
    { sql: bump("price = ?", "price"), args: [price, at, jobId, version] },
    eventStatement(jobId, user.id, "price_changed", { from: job.price, to: price }, guard),
  ], "immediate");
  return settle(jobId, version, at, "price");
}
