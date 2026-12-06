import "server-only";
import { db } from "@/lib/db";
import { toUser, toUsersPerRow, type Sql } from "@/features/notifications/write";

type Result = { ok: true } | { ok: false; error: string };

const MOVE = "UPDATE leads SET owner_id = ?, lease_until = NULL, version = version + 1, updated_at = ?";

/**
 * The notifications for a move: each previous owner hears how many of their leads went (and to whom), the new owner how
 * many they got. They count the rows `where` selects whose owner actually changes, so they go before the UPDATE with
 * the same WHERE. `tellLosers` is off for a hand-over, where the previous owner is being deactivated.
 */
function moveNotes(where: Sql, toUserId: string | null, at: string, actorId: string, tellLosers: boolean): Sql[] {
  const changing = `${where.sql} AND owner_id IS NOT ?`;
  const changingArgs = [...where.args, toUserId];
  const notes: Sql[] = [];
  if (tellLosers) {
    const dest = toUserId === null
      ? { sql: "'back to the queue'", args: [] }
      : { sql: "'to ' || COALESCE((SELECT name FROM user WHERE id = ?), 'another caller')", args: [toUserId] };
    notes.push(toUsersPerRow("g.prev", {
      kind: "leads_moved",
      title: { sql: `'An admin moved ' || g.n || ' of your leads ' || ${dest.sql}`, args: dest.args },
      href: null,
      dedupeKey: { sql: "NULL", args: [] },
      from: { sql: `(SELECT owner_id AS prev, COUNT(*) AS n FROM leads WHERE ${changing} AND owner_id IS NOT NULL GROUP BY owner_id) g`, args: changingArgs },
    }, { sql: "1", args: [] }, at, actorId));
  }
  if (toUserId !== null) {
    const count = { sql: `(SELECT COUNT(*) FROM leads WHERE ${changing})`, args: changingArgs };
    notes.push(toUser({ sql: "?", args: [toUserId] }, {
      kind: "leads_moved",
      title: { sql: `'An admin gave you ' || ${count.sql} || CASE WHEN ${count.sql} = 1 THEN ' lead' ELSE ' leads' END`, args: [...count.args, ...count.args] },
      href: { sql: "'/leads'", args: [] },
    }, { sql: `${count.sql} > 0`, args: count.args }, at, actorId));
  }
  return notes;
}

/** Hand a lead to another caller (or back to the queue with null). Optimistic on `version`. */
export async function reassign(leadId: number, version: number, toUserId: string | null, actorId: string): Promise<Result> {
  const at = new Date().toISOString();
  const where = { sql: "id = ? AND version = ?", args: [leadId, version] };
  const results = await db().batch([
    ...moveNotes(where, toUserId, at, actorId, true),
    { sql: `${MOVE} WHERE ${where.sql} RETURNING id`, args: [toUserId, at, ...where.args] },
  ], "immediate");
  return results[results.length - 1].rows.length ? { ok: true } : { ok: false, error: "This lead changed. Reload to see the latest." };
}

export async function ownedCount(userId: string): Promise<number> {
  const row = await db().get("SELECT COUNT(*) AS n FROM leads WHERE owner_id = ?", [userId]);
  return Number(row?.n ?? 0);
}

/** On deactivation: every lead (and follow-up) of one caller moves to another. Returns the count. */
export async function handOverAll(fromUserId: string, toUserId: string, actorId: string): Promise<number> {
  const at = new Date().toISOString();
  const where = { sql: "owner_id = ?", args: [fromUserId] };
  const results = await db().batch([
    ...moveNotes(where, toUserId, at, actorId, false),
    { sql: `${MOVE} WHERE ${where.sql} RETURNING id`, args: [toUserId, at, ...where.args] },
  ], "immediate");
  return results[results.length - 1].rows.length;
}

export type LeadVersion = { leadId: number; version: number };

/**
 * Bulk reassign in one batch. A lead whose version moved on since the page loaded (someone
 * called it, another admin moved it) is skipped rather than overwritten.
 */
export async function reassignMany(items: LeadVersion[], toUserId: string | null, actorId: string): Promise<{ moved: number; skipped: number }> {
  if (!items.length) return { moved: 0, skipped: 0 };
  const at = new Date().toISOString();
  const where = { sql: `(id, version) IN (VALUES ${items.map(() => "(?, ?)").join(", ")})`, args: items.flatMap((i) => [i.leadId, i.version]) };
  const results = await db().batch([
    ...moveNotes(where, toUserId, at, actorId, true),
    { sql: `${MOVE} WHERE ${where.sql} RETURNING id`, args: [toUserId, at, ...where.args] },
  ], "immediate");
  const moved = results[results.length - 1].rows.length;
  return { moved, skipped: items.length - moved };
}
