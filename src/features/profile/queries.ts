import "server-only";
import { db } from "@/lib/db";

/** True when the user has a password to change (same test as auth-config.ts); Google-only accounts have none. */
export async function hasPassword(userId: string): Promise<boolean> {
  const row = await db().get("SELECT 1 AS ok FROM account WHERE userId = ? AND providerId = 'credential' AND password IS NOT NULL", [userId]);
  return !!row;
}
