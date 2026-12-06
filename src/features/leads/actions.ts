"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/guard";
import { rateLimit } from "@/lib/rate-limit";
import { logError } from "@/lib/redact";
import { reassign, reassignMany } from "./reassign";

const schema = z.object({ leadId: z.number().int().positive(), version: z.number().int().min(0), toUserId: z.string().min(1).nullable() });

export async function reassignLead(raw: unknown) {
  const admin = await requireAdmin();
  if (!(await rateLimit(`admin:${admin.id}`, 30, 60_000))) return { ok: false as const, error: "Too many actions. Wait a minute." };
  const input = schema.safeParse(raw);
  if (!input.success) return { ok: false as const, error: "Something went wrong" };
  try {
    const r = await reassign(input.data.leadId, input.data.version, input.data.toUserId, admin.id);
    revalidatePath(`/leads/${input.data.leadId}`);
    return r;
  } catch (e) {
    logError("reassign", e);
    return { ok: false as const, error: "Something went wrong" };
  }
}

const bulkSchema = z.object({
  items: z.array(z.object({ leadId: z.number().int().positive(), version: z.number().int().min(0) })).min(1).max(100),
  toUserId: z.string().min(1).nullable(),
});

export async function reassignLeads(raw: unknown) {
  const admin = await requireAdmin();
  if (!(await rateLimit(`admin:${admin.id}`, 30, 60_000))) return { ok: false as const, error: "Too many actions. Wait a minute." };
  const input = bulkSchema.safeParse(raw);
  if (!input.success) return { ok: false as const, error: "Something went wrong" };
  try {
    const r = await reassignMany(input.data.items, input.data.toUserId, admin.id);
    revalidatePath("/leads");
    return { ok: true as const, ...r };
  } catch (e) {
    logError("reassignLeads", e);
    return { ok: false as const, error: "Something went wrong" };
  }
}
