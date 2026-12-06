"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/guard";
import { rateLimit } from "@/lib/rate-limit";
import { logError } from "@/lib/redact";
import type { Result } from "@/lib/result";
import { saveSettings, saveSlot } from "./queries";
import { runSweep } from "@/features/notifications/sweep";
import { sweepClient } from "@/features/notifications/sweep-client";
import { settingsErrorMessage, settingsPatchSchema, slotInputSchema } from "./schema";

const BUSY: Result = { ok: false, error: "Too many actions. Wait a minute." };
const FAILED: Result = { ok: false, error: "Something went wrong" };

export async function updateSettings(raw: unknown): Promise<Result> {
  const user = await requireAdmin();
  if (!(await rateLimit(`settings:${user.id}`, 60, 60_000))) return BUSY;
  const parsed = settingsPatchSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: settingsErrorMessage(parsed.error) };
  try {
    await saveSettings(parsed.data);
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    logError("updateSettings", e);
    return FAILED;
  }
}

/** Create a slot, or edit one when `id` is given. Switching one off returns its future jobs to the backlog. */
export async function upsertSlot(raw: unknown): Promise<Result & { returnedJobs?: number }> {
  const user = await requireAdmin();
  if (!(await rateLimit(`settings:${user.id}`, 60, 60_000))) return BUSY;
  const parsed = slotInputSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the slot" };
  try {
    const result = await saveSlot(user, parsed.data);
    if (result.ok) revalidatePath("/", "layout");
    return result;
  } catch (e) {
    logError("upsertSlot", e);
    return FAILED;
  }
}

/** Settings → Daily notifications → Run now: the sweep, whatever the hour (dedupe keys keep it from repeating rows). */
export async function runSweepNow(): Promise<Result & { counts?: Record<string, number> }> {
  const user = await requireAdmin();
  if (!(await rateLimit(`settings:${user.id}`, 60, 60_000))) return BUSY;
  try {
    const counts = await runSweep(sweepClient());
    revalidatePath("/", "layout");
    return { ok: true, counts };
  } catch (e) {
    logError("runSweepNow", e);
    return FAILED;
  }
}
