export type Role = "admin" | "caller";
export type SessionUser = { id: string; name: string; email: string; role: Role };
type MaybeSession = { user: { id: string; name: string; email: string; role?: string | null; banned?: boolean | null } } | null;

export class Forbidden extends Error {
  constructor() { super("Forbidden"); }
}

/** A usable signed-in user, or null when there is no session or the account is deactivated. */
export function resolveUser(session: MaybeSession): SessionUser | null {
  if (!session || session.user.banned) return null;
  const { id, name, email, role } = session.user;
  return { id, name, email, role: role === "admin" ? "admin" : "caller" };
}

export function assertAdmin(user: SessionUser): SessionUser {
  if (user.role !== "admin") throw new Forbidden();
  return user;
}
