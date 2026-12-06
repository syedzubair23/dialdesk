import "server-only";
import { sessionHeaders } from "./session-headers";
import { notFound, redirect } from "next/navigation";
import { getAuth } from "./auth";
import { assertAdmin, resolveUser, type SessionUser } from "./guard-core";

export type { SessionUser } from "./guard-core";

/** Every page and every Server Action calls this itself: actions are public POST endpoints. */
export async function requireUser(): Promise<SessionUser> {
  const session = await getAuth().api.getSession({ headers: await sessionHeaders() });
  const user = resolveUser(session);
  if (!user) redirect("/sign-in");
  return user;
}

export async function requireAdmin(): Promise<SessionUser> {
  return assertAdmin(await requireUser());
}

/** For admin pages: a caller gets the not-found page (as if the page didn't exist), not an error. */
export async function requireAdminPage(): Promise<SessionUser> {
  const user = await requireUser();
  if (user.role !== "admin") notFound();
  return user;
}

/** Route handlers can't redirect: an admin, or the 401/403 response to send back instead. */
export async function routeAdmin(): Promise<SessionUser | Response> {
  const user = resolveUser(await getAuth().api.getSession({ headers: await sessionHeaders() }));
  if (!user) return Response.json({ error: "Sign in again" }, { status: 401 });
  if (user.role !== "admin") return Response.json({ error: "Forbidden" }, { status: 403 });
  return user;
}
