"use server";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { getAuth } from "@/lib/auth";
import { requireUser } from "@/lib/guard";
import { rateLimit } from "@/lib/rate-limit";
import { logError } from "@/lib/redact";
import type { Result } from "@/lib/result";
import { changePasswordSchema, nameSchema } from "./schema";
import { hasPassword } from "./queries";

const BUSY = "Too many attempts. Wait a minute.";
const FAILED = "Something went wrong";

async function session() {
  const user = await requireUser();
  return { user, allowed: await rateLimit(`profile:${user.id}`, 10, 60_000) };
}

export async function updateName(raw: unknown): Promise<Result> {
  const { allowed } = await session();
  if (!allowed) return { ok: false, error: BUSY };
  const parsed = nameSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Enter your name" };
  try {
    await getAuth().api.updateUser({ body: { name: parsed.data.name }, headers: await headers() });
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    logError("updateName", e);
    return { ok: false, error: FAILED };
  }
}

export async function changePassword(raw: unknown): Promise<Result & { field?: "currentPassword" }> {
  const { user, allowed } = await session();
  if (!allowed) return { ok: false, error: BUSY };
  const parsed = changePasswordSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? FAILED };
  try {
    if (!(await hasPassword(user.id))) return { ok: false, error: "You sign in with Google" };
    const { currentPassword, newPassword } = parsed.data;
    await getAuth().api.changePassword({ body: { currentPassword, newPassword, revokeOtherSessions: true }, headers: await headers() });
    return { ok: true };
  } catch (e) {
    if ((e as { body?: { code?: string } })?.body?.code === "INVALID_PASSWORD") {
      return { ok: false, error: "Current password is wrong", field: "currentPassword" };
    }
    logError("changePassword", e);
    return { ok: false, error: FAILED };
  }
}
