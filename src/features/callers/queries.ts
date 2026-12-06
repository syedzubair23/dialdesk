import "server-only";
import { db } from "@/lib/db";

/** `invited`: no way to sign in yet (no password, no Google link), so the invite is still pending. */
export type Caller = { id: string; name: string; email: string; role: "admin" | "caller"; active: boolean; leads: number; invited: boolean };

export async function listCallers(): Promise<Caller[]> {
  const rows = await db().all(`SELECT id, name, email, role, banned, (SELECT COUNT(*) FROM leads WHERE owner_id = user.id) AS leads,
      NOT EXISTS (SELECT 1 FROM account WHERE account.userId = user.id) AS invited
     FROM user ORDER BY createdAt`);
  return rows.map((r) => ({
    id: String(r.id), name: String(r.name), email: String(r.email),
    role: r.role === "admin" ? "admin" : "caller", active: Number(r.banned ?? 0) !== 1, leads: Number(r.leads ?? 0),
    invited: Number(r.invited) === 1,
  }));
}
