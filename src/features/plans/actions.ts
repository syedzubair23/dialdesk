"use server";
import { revalidatePath } from "next/cache";
import type { z } from "zod";
import { isRealDate } from "@/lib/dates";
import { requireUser } from "@/lib/guard";
import { rateLimit } from "@/lib/rate-limit";
import { logError } from "@/lib/redact";
import type { Result } from "@/lib/result";
import { savePlan, snoozePlan, stopPlan } from "./queries";
import { savePlanSchema, snoozePlanSchema, stopPlanSchema } from "./schema";

const BUSY: Result = { ok: false, error: "Too many actions. Wait a minute." };
const FAILED: Result = { ok: false, error: "Something went wrong" };
const INVALID: Result = { ok: false, error: "Check the plan details" };

/** Parse, then run `run` for the signed-in user. A date that is well formed but not real gets its own message. */
async function handle<S extends z.ZodType>(name: string, schema: S, raw: unknown, dateOf: (v: z.infer<S>) => string | null,
  run: (user: Awaited<ReturnType<typeof requireUser>>, v: z.infer<S>) => Promise<Result & { openJobs?: number }>) {
  const user = await requireUser();
  if (!(await rateLimit(`plans:${user.id}`, 60, 60_000))) return BUSY;
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return INVALID;
  const date = dateOf(parsed.data);
  if (date !== null && !isRealDate(date)) return { ok: false as const, error: "That date does not exist" };
  try {
    const result = await run(user, parsed.data);
    if (result.ok) revalidatePath("/", "layout");
    return result;
  } catch (e) {
    logError(name, e);
    return FAILED;
  }
}

export async function savePlanAction(raw: unknown): Promise<Result> {
  return handle("savePlanAction", savePlanSchema, raw, (v) => v.lastServiceDate, (u, v) => savePlan(u, v));
}

export async function stopPlanAction(raw: unknown): Promise<Result & { openJobs?: number }> {
  return handle("stopPlanAction", stopPlanSchema, raw, () => null, (u, v) => stopPlan(u, v));
}

export async function snoozePlanAction(raw: unknown): Promise<Result> {
  return handle("snoozePlanAction", snoozePlanSchema, raw, (v) => v.until, (u, v) => snoozePlan(u, v));
}
