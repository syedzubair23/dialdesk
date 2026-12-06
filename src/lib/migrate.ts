import { getMigrations } from "better-auth/db/migration";
import type { Auth } from "./auth-config";

/** Create or extend Better Auth's own tables (user, session, account, verification, rateLimit). */
export async function migrateAuth(auth: Auth): Promise<void> {
  const { runMigrations } = await getMigrations(auth.options, { throwOnUnsafe: true });
  await runMigrations();
}
