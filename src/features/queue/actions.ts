"use server";
import { REGION_LABEL } from "@/lib/regions";
import { inline } from "@/lib/labels";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/guard";
import { rateLimit } from "@/lib/rate-limit";
import { logError } from "@/lib/redact";
import { DEFAULT_QUEUE_REGIONS, queueRegionsSchema } from "./filters";
import { claimNextLead } from "./queries";

export type ClaimResult = { ok: true } | { ok: false; error: string };

export async function takeNextLead(rawRegions: unknown = DEFAULT_QUEUE_REGIONS): Promise<ClaimResult> {
  const user = await requireUser();
  if (!(await rateLimit(`claim:${user.id}`, 30, 60_000))) return { ok: false, error: "Too many actions. Wait a minute." };
  const regions = queueRegionsSchema.safeParse(rawRegions);
  if (!regions.success) return { ok: false, error: `Choose at least one ${inline(REGION_LABEL)}.` };
  try {
    await claimNextLead(user.id, undefined, regions.data);
  } catch (e) {
    logError("takeNextLead", e);
    return { ok: false, error: "Something went wrong" };
  }
  revalidatePath("/next");
  return { ok: true };
}
