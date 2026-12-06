import "server-only";
import { cookies, headers } from "next/headers";

/**
 * Request headers whose Cookie reflects cookies set earlier in this same Server Action.
 * `headers()` keeps the browser's original Cookie header, so after Better Auth rotates the
 * session (change password with revokeOtherSessions) the re-render would look up the deleted
 * session and bounce the user to /sign-in. `cookies()` includes the new session cookie.
 */
export async function sessionHeaders(): Promise<Headers> {
  const merged = new Headers(await headers());
  const cookie = (await cookies()).toString();
  if (cookie) merged.set("cookie", cookie);
  return merged;
}
