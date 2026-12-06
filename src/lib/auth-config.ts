import { betterAuth } from "better-auth";
import { admin } from "better-auth/plugins";
import { nextCookies } from "better-auth/next-js";
import { LibsqlDialect } from "@libsql/kysely-libsql";
import type { Client } from "@libsql/client";
import { sendEmail } from "./email";
import { accessEmail } from "./email-templates";
import { logError } from "./redact";
import { plainRows } from "./plain-rows";
import { allowUserCreate } from "./signup-guard";
import { googleEnabled } from "./google";

type Settings = { baseURL?: string; secret?: string };
type Executor = { execute: (stmt: { sql: string; args: unknown[] }) => Promise<{ rows: unknown[] }> };

async function hasPassword(client: unknown, userId: string): Promise<boolean> {
  const r = await (client as Executor).execute({
    sql: "SELECT 1 FROM account WHERE userId = ? AND providerId = 'credential' AND password IS NOT NULL", args: [userId] });
  return r.rows.length > 0;
}

/** Invite and reset links expire after one hour; the email wording says so (email-templates.ts). */
export const ACCESS_LINK_SECONDS = 3600;

/** Build the auth instance on any libSQL-compatible client (prod DB or the test DB). */
export function createAuth(client: unknown, settings: Settings = {}) {
  return betterAuth({
    baseURL: settings.baseURL ?? process.env.BETTER_AUTH_URL,
    secret: settings.secret ?? process.env.BETTER_AUTH_SECRET,
    database: { dialect: new LibsqlDialect({ client: plainRows(client as never) as Client }), type: "sqlite" },
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      minPasswordLength: 10,
      revokeSessionsOnPasswordReset: true,
      resetPasswordTokenExpiresIn: ACCESS_LINK_SECONDS,
      // Invites reuse the reset flow: someone with no password yet gets the invite wording.
      // This path serves the public "Forgot password?" form only; Better Auth swallows errors here,
      // which is right for it. Admin invites/resends use emailAccessLink() so failures surface.
      sendResetPassword: async ({ user, url }) => {
        // Deactivated people never get a link. The public form still shows its generic message.
        if ((user as { banned?: boolean | null }).banned) return;
        await sendEmail({ to: user.email, ...accessEmail(user.name, url, !(await hasPassword(client, user.id))) })
          .catch((e) => logError("auth-email", e));
      },
    },
    // Google is optional: without GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET the app is password-only.
    socialProviders: googleEnabled() ? {
      google: {
        clientId: process.env.GOOGLE_CLIENT_ID!,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
        disableImplicitSignUp: true,
        disableSignUp: true, // server-side; a client's requestSignUp cannot override it
      },
    } : {},
    databaseHooks: {
      user: { create: { before: async (_user, ctx) => (allowUserCreate(ctx) ? undefined : false) } },
    },
    account: {
      accountLinking: {
        enabled: true,
        trustedProviders: ["google"],
        // Better Auth's default (true) refuses to attach Google to an account whose email isn't marked
        // verified, and admin-created invites never are, so every invited person got "not invited".
        // That default guards against a stranger pre-registering someone's email with a password;
        // here sign-up is disabled and only admins create accounts. Google verifies the address, and
        // it must still match the invited email exactly.
        requireLocalEmailVerified: false,
      },
    },
    rateLimit: { enabled: true, storage: "database", window: 60, max: 30 },
    // Better Auth's built-in "user" role is what the app calls a caller.
    plugins: [admin({ defaultRole: "user", adminRoles: ["admin"] }), nextCookies()],
  });
}

export type Auth = ReturnType<typeof createAuth>;
