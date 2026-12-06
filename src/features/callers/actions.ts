"use server";
import { revalidatePath } from "next/cache";
import { getAuth } from "@/lib/auth";
import { requireAdmin } from "@/lib/guard";
import { rateLimit } from "@/lib/rate-limit";
import { logError } from "@/lib/redact";
import { activeSchema, inviteSchema, passwordSchema, roleSchema } from "./schema";
import { deleteInvite, inviteCaller, sendAccessEmail, setActive, setPassword, setRole } from "./service";
import { userIdSchema } from "./schema";
import { handOverAll } from "@/features/leads/reassign";

type Result = { ok: true; message?: string } | { ok: false; error: string };

async function guarded(name: string, run: (adminId: string) => Promise<Result>): Promise<Result> {
  const admin = await requireAdmin();
  if (!(await rateLimit(`admin:${admin.id}`, 30, 60_000))) return { ok: false, error: "Too many actions. Wait a minute." };
  try {
    const r = await run(admin.id);
    revalidatePath("/admin/callers");
    return r;
  } catch (e) {
    logError(name, e);
    return { ok: false, error: "Something went wrong" };
  }
}

export async function inviteAction(raw: unknown): Promise<Result> {
  return guarded("invite", async () => {
    const input = inviteSchema.safeParse(raw);
    if (!input.success) return { ok: false, error: "Check the name and email" };
    const r = await inviteCaller(getAuth(), input.data);
    if (!r.ok) return r;
    return r.emailed
      ? { ok: true, message: "Invite sent" }
      : { ok: false, error: "Invited, but the email was not sent. Use Resend invite, or Set password." };
  });
}

export async function setPasswordAction(raw: unknown): Promise<Result> {
  return guarded("set-password", async () => {
    const input = passwordSchema.safeParse(raw);
    return input.success ? setPassword(getAuth(), input.data) : { ok: false, error: "Use at least 10 characters" };
  });
}

export async function setActiveAction(raw: unknown): Promise<Result> {
  return guarded("set-active", async (adminId) => {
    const input = activeSchema.safeParse(raw);
    if (!input.success) return { ok: false, error: "Something went wrong" };
    const { userId, active, handoverTo } = input.data;
    if (userId === adminId) return { ok: false, error: "You cannot deactivate yourself" };
    if (active) {
      await setActive(getAuth(), { userId, active });
      return { ok: true, message: "Reactivated" };
    }
    if (!handoverTo || handoverTo === userId) return { ok: false, error: "Choose who takes over their leads" };
    const moved = await handOverAll(userId, handoverTo, adminId);
    await setActive(getAuth(), { userId, active });
    return { ok: true, message: `Deactivated. ${moved} lead${moved === 1 ? "" : "s"} moved.` };
  });
}

export async function setRoleAction(raw: unknown): Promise<Result> {
  return guarded("set-role", async (adminId) => {
    const input = roleSchema.safeParse(raw);
    if (!input.success) return { ok: false, error: "Something went wrong" };
    if (input.data.userId === adminId) return { ok: false, error: "You cannot change your own role" };
    return setRole(getAuth(), input.data);
  });
}

/** Resend the invite (no password yet) or send a reset link. At most 3 per person per 10 minutes. */
export async function sendAccessEmailAction(raw: unknown): Promise<Result> {
  return guarded("send-access-email", async () => {
    const input = userIdSchema.safeParse(raw);
    if (!input.success) return { ok: false, error: "Something went wrong" };
    if (!(await rateLimit(`access-email:${input.data.userId}`, 3, 10 * 60_000))) {
      return { ok: false, error: "Already sent 3 emails to them in the last 10 minutes. Wait, or set a password." };
    }
    const r = await sendAccessEmail(getAuth(), input.data.userId);
    if (!r.ok) return r;
    return { ok: true, message: r.kind === "invite" ? "Invite sent again" : "Password reset link sent" };
  });
}

/** Only for invites nobody used; anyone who used the app is deactivated instead. */
export async function deleteInviteAction(raw: unknown): Promise<Result> {
  return guarded("delete-invite", async (adminId) => {
    const input = userIdSchema.safeParse(raw);
    if (!input.success) return { ok: false, error: "Something went wrong" };
    if (input.data.userId === adminId) return { ok: false, error: "You cannot delete yourself" };
    const r = await deleteInvite(getAuth(), input.data.userId);
    return r.ok ? { ok: true, message: "Invite deleted" } : r;
  });
}
