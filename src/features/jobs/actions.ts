"use server";
import { revalidatePath } from "next/cache";
import type { ZodType } from "zod";
import { requireAdmin } from "@/lib/guard";
import type { SessionUser } from "@/lib/guard-core";
import { rateLimit } from "@/lib/rate-limit";
import { logError } from "@/lib/redact";
import type { Result } from "@/lib/result";
import { listSlots } from "@/features/settings/queries";
import { searchLeadsFor, type LeadPick } from "./lead-search";
import { assignJob, cancelJob, createAssignedJob, createJob, markJobDone, rescheduleJob, unassignJob, undoJobDone } from "./queries";
import { addJobSchema, assignSchema, cancelSchema, createAssignedSchema, jobErrorMessage, markDoneSchema, rescheduleSchema, unassignSchema, undoDoneSchema } from "./schema";

/** Admin guard, rate limit, validation, then the query; revalidates only on success. */
async function run<T, R extends { ok: boolean }>(name: string, schema: ZodType<T>, raw: unknown,
  query: (user: SessionUser, input: T) => Promise<R>): Promise<R | { ok: false; error: string }> {
  const user = await requireAdmin();
  if (!(await rateLimit(`jobs:${user.id}`, 60, 60_000))) return { ok: false, error: "Too many actions. Wait a minute." };
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: jobErrorMessage(parsed.error) };
  try {
    const result = await query(user, parsed.data);
    if (result.ok) revalidatePath("/", "layout");
    return result;
  } catch (e) {
    logError(name, e);
    return { ok: false, error: "Something went wrong" };
  }
}

export async function assign(raw: unknown): Promise<Result> {
  return run("assignJob", assignSchema, raw, (u, i) => assignJob(u, i));
}
export async function unassign(raw: unknown): Promise<Result> {
  return run("unassignJob", unassignSchema, raw, (u, i) => unassignJob(u, i));
}
export async function markDone(raw: unknown): Promise<Result> {
  return run("markJobDone", markDoneSchema, raw, (u, i) => markJobDone(u, i));
}
export async function undoDone(raw: unknown): Promise<Result & { keptNextJob?: boolean; planKept?: boolean }> {
  return run("undoJobDone", undoDoneSchema, raw, (u, i) => undoJobDone(u, i));
}
export async function cancel(raw: unknown): Promise<Result> {
  return run("cancelJob", cancelSchema, raw, (u, i) => cancelJob(u, i));
}
export async function reschedule(raw: unknown): Promise<Result> {
  return run("rescheduleJob", rescheduleSchema, raw, (u, i) => rescheduleJob(u, i));
}

/** A manual job from the lead page. */
export async function addJob(raw: unknown): Promise<Result & { id?: number }> {
  return run("addJob", addJobSchema, raw, async (user, input) => {
    if (input.slotId != null && !(await listSlots()).some((s) => s.id === input.slotId)) {
      return { ok: false as const, error: "That slot is switched off" };
    }
    return createJob(user, { ...input, source: "manual" });
  });
}

/** A new job booked straight onto the calendar with its crew. */
export async function createAssigned(raw: unknown): Promise<Result & { id?: number }> {
  return run("createAssignedJob", createAssignedSchema, raw, (u, i) => createAssignedJob(u, i));
}

/** Customers for the New job dialog, searched as the admin types (its own, looser rate limit). */
export async function searchLeads(raw: unknown): Promise<LeadPick[]> {
  const user = await requireAdmin();
  if (typeof raw !== "string" || !(await rateLimit(`lead-search:${user.id}`, 120, 60_000))) return [];
  try {
    return await searchLeadsFor(raw);
  } catch (e) {
    logError("searchLeads", e);
    return [];
  }
}
