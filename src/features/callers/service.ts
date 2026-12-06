import { ACCESS_LINK_SECONDS, type Auth } from "@/lib/auth-config";
import { generateId } from "better-auth";
import { db } from "@/lib/db";
import { sendEmail } from "@/lib/email";
import { accessEmail } from "@/lib/email-templates";
import { logError } from "@/lib/redact";
import type { InviteInput } from "./schema";

type Result = { ok: true } | { ok: false; error: string };

/** Create the account (no password yet) and email a set-password link. Google sign-in also works. */
export async function inviteCaller(auth: Auth, input: InviteInput): Promise<(Result & { emailed?: boolean })> {
  const ctx = await auth.$context;
  const existing = await ctx.internalAdapter.findUserByEmail(input.email);
  if (existing) {
    return (existing.user as { banned?: boolean | null }).banned
      ? { ok: false, error: "This account is deactivated. Reactivate it instead." }
      : { ok: false, error: "That email is already invited" };
  }
  const created = await auth.api.createUser({ body: { email: input.email, name: input.name, role: input.role === "admin" ? "admin" : "user" } });
  try {
    await emailAccessLink(auth, created.user, true);
  } catch (e) {
    logError("invite", e);
    return { ok: true, emailed: false };
  }
  return { ok: true, emailed: true };
}

/**
 * Create a set-password link exactly as Better Auth's requestPasswordReset does (same token
 * identifier, value and expiry, so its /reset-password route accepts it) and send it ourselves.
 * Unlike that route, a failed send throws, so the admin is told instead of seeing "sent".
 */
async function emailAccessLink(auth: Auth, user: { id: string; name: string; email: string }, invited: boolean): Promise<void> {
  const ctx = await auth.$context;
  const token = generateId(24);
  await ctx.internalAdapter.createVerificationValue({
    value: user.id, identifier: `reset-password:${token}`, expiresAt: new Date(Date.now() + ACCESS_LINK_SECONDS * 1000),
  });
  const url = `${ctx.baseURL}/reset-password/${token}?callbackURL=${encodeURIComponent("/reset-password")}`;
  await sendEmail({ to: user.email, ...accessEmail(user.name, url, invited) });
}

/** Admin sets a password directly (for when email is not set up or the link expired). */
export async function setPassword(auth: Auth, { userId, password }: { userId: string; password: string }): Promise<Result> {
  if (password.length < 10) return { ok: false, error: "Use at least 10 characters" };
  const ctx = await auth.$context;
  const hash = await ctx.password.hash(password);
  const accounts = await ctx.internalAdapter.findAccounts(userId);
  if (accounts.some((a) => a.providerId === "credential")) await ctx.internalAdapter.updatePassword(userId, hash);
  else await ctx.internalAdapter.linkAccount({ userId, providerId: "credential", accountId: userId, password: hash });
  await ctx.internalAdapter.deleteUserSessions(userId); // a new password ends every old session
  return { ok: true };
}

/** Deactivate (ban + sign out everywhere) or reactivate an account. */
export async function setActive(auth: Auth, { userId, active }: { userId: string; active: boolean }): Promise<Result> {
  const ctx = await auth.$context;
  await ctx.internalAdapter.updateUser(userId, { banned: !active, banReason: active ? null : "Deactivated by admin" });
  if (!active) await ctx.internalAdapter.deleteUserSessions(userId);
  return { ok: true };
}

/** Promote to admin or back to caller (Better Auth's built-in "user" role). */
export async function setRole(auth: Auth, { userId, role }: { userId: string; role: "admin" | "caller" }): Promise<Result> {
  const ctx = await auth.$context;
  await ctx.internalAdapter.updateUser(userId, { role: role === "admin" ? "admin" : "user" });
  return { ok: true };
}

/**
 * Resend access: the invite email if they have no password yet, otherwise a reset link.
 * Same flow as "Forgot password?", but the admin hears about a failed send.
 */
export async function sendAccessEmail(auth: Auth, userId: string): Promise<{ ok: true; kind: "invite" | "reset" } | { ok: false; error: string }> {
  const ctx = await auth.$context;
  const user = await ctx.internalAdapter.findUserById(userId);
  if (!user) return { ok: false, error: "That person no longer exists" };
  if ((user as { banned?: boolean | null }).banned) return { ok: false, error: "Reactivate them first" };
  const accounts = await ctx.internalAdapter.findAccounts(userId);
  const kind = accounts.some((a) => a.providerId === "credential" && a.password) ? "reset" : "invite";
  try {
    await emailAccessLink(auth, user, kind === "invite");
  } catch (e) {
    logError("send-access-email", e);
    return { ok: false, error: "The email was not sent. Try again, or set a password for them." };
  }
  return { ok: true, kind };
}

/**
 * Hard delete is only for an invite nobody used (e.g. a typo'd email): no sign-in method,
 * no session, no calls, no leads. Anyone who used the app is deactivated instead, so call
 * history keeps saying who made each call.
 */
export async function deleteInvite(auth: Auth, userId: string): Promise<Result> {
  const ctx = await auth.$context;
  const row = await db().get(
    `SELECT (SELECT COUNT(*) FROM account WHERE userId = ?) + (SELECT COUNT(*) FROM session WHERE userId = ?)
          + (SELECT COUNT(*) FROM calls WHERE user_id = ?) + (SELECT COUNT(*) FROM leads WHERE owner_id = ?) AS used`,
    [userId, userId, userId, userId],
  );
  if (Number(row?.used ?? 0) > 0) return { ok: false, error: "They have already used their account. Deactivate them instead." };
  await db().run("DELETE FROM verification WHERE value = ?", [userId]); // their pending set-password links
  await ctx.internalAdapter.deleteUser(userId);
  return { ok: true };
}
