"use server";
import { REGION_LABEL } from "@/lib/regions";
import { inline } from "@/lib/labels";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/guard";
import { rateLimit } from "@/lib/rate-limit";
import { checkFollowUp } from "@/lib/dates";
import { logError } from "@/lib/redact";
import { queueRegionsSchema } from "@/features/queue/filters";
import { claimNextLead } from "@/features/queue/queries";
import { listSlots } from "@/features/settings/queries";
import { recordOutcome, type Result } from "./queries";
import { logOutcomeSchema } from "./schema";

/** Log what happened on a call; on the Next lead screen, also hand over the next lead. */
export async function logOutcome(raw: unknown, opts: { claimNext?: boolean; regions?: unknown } = {}): Promise<Result> {
  const user = await requireUser();
  if (!(await rateLimit(`calls:${user.id}`, 60, 60_000))) return { ok: false, error: "Too many actions. Wait a minute." };
  const parsed = logOutcomeSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Check the outcome and date" };
  const regions = queueRegionsSchema.optional().safeParse(opts.regions);
  if (!regions.success) return { ok: false, error: `Choose at least one ${inline(REGION_LABEL)}.` };
  if (parsed.data.followUpAt) {
    const date = checkFollowUp(parsed.data.followUpAt, new Date());
    if (!date.ok) return date;
  }
  try {
    if (parsed.data.slotId && parsed.data.outcome === "booked" && !(await listSlots()).some((s) => s.id === parsed.data.slotId)) {
      return { ok: false, error: "That slot is switched off" };
    }
    const result = await recordOutcome(user, parsed.data);
    // On a conflict, leave the page alone: a refresh would unmount the form and hide the message.
    if (!result.ok) return result;
    // The outcome is saved; failing to fetch the next lead must not make it look unsaved.
    if (opts.claimNext) {
      try { await claimNextLead(user.id, undefined, regions.data); } catch (e) { logError("claimAfterOutcome", e); }
    }
    revalidatePath("/", "layout");
    return result;
  } catch (e) {
    if (e instanceof Error && e.message === "Pick a date") return { ok: false, error: "Pick a date" };
    logError("logOutcome", e);
    return { ok: false, error: "Something went wrong" };
  }
}
