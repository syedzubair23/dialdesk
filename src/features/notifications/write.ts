import type { NotificationKind } from "./kinds";

export type Sql = { sql: string; args: (string | number | null)[] };

/** A bound literal, usable wherever a self-contained SQL expression is wanted. */
export const text = (s: string): Sql => ({ sql: "?", args: [s] });

/**
 * `title` and `href` are self-contained SQL expressions: a bound literal via `text()`, or a scalar subquery that
 * carries its own args, e.g. `{ sql: "(SELECT name FROM leads WHERE id = ?)", args: [id] }`.
 */
export type Note = { kind: NotificationKind; title: Sql; href: Sql | null; dedupeKey?: string };

const ACTIVE = "COALESCE(u.banned, 0) = 0";

/** One row per source row: `from` is extra FROM items (joined to `user u`), `dedupeKey` an expression over them. */
export type RowNote = { kind: NotificationKind; title: Sql; href: Sql | null; dedupeKey: Sql; from: Sql };

function insert(note: Note | RowNote, who: Sql, at: string, actorId: string, when: Sql): Sql {
  const href = note.href ?? { sql: "NULL", args: [] };
  const per = "from" in note ? note : null;
  const dedupe = per ? per.dedupeKey : { sql: "?", args: [(note as Note).dedupeKey ?? null] };
  const from = per ? `, ${per.from.sql}` : "";
  return {
    // OR IGNORE also drops a row whose title subquery yields NULL (e.g. a deleted lead): intentional.
    sql: `INSERT OR IGNORE INTO notifications (user_id, kind, title, href, dedupe_key, created_at)
          SELECT u.id, ?, ${note.title.sql}, ${href.sql}, ${dedupe.sql}, ?
            FROM user u${from} WHERE ${who.sql} AND ${ACTIVE} AND u.id != ? AND (${when.sql})`,
    args: [note.kind, ...note.title.args, ...href.args, ...dedupe.args, at, ...(per?.from.args ?? []), ...who.args, actorId, ...when.args],
  };
}

/**
 * One notification for every active admin except the actor, if `when` holds. A plain statement for a write batch: it
 * belongs after the statement(s) that make `when` true, in the same batch. A repeated `dedupeKey` inserts nothing.
 */
export function toAdmins(note: Note, when: Sql, at: string, actorId: string): Sql {
  return insert(note, { sql: "u.role = 'admin'", args: [] }, at, actorId, when);
}

/** Like `toAdmins` for one recipient; `userIdSql` is a scalar expression, and a NULL, banned or acting recipient gets nothing. */
export function toUser(userIdSql: Sql, note: Note, when: Sql, at: string, actorId: string): Sql {
  return insert(note, { sql: `u.id = (${userIdSql.sql})`, args: userIdSql.args }, at, actorId, when);
}

/** `toAdmins` for a note that repeats per row of `note.from` (e.g. one per open job), each with its own dedupe key. */
export function toAdminsPerRow(note: RowNote, when: Sql, at: string, actorId: string): Sql {
  return insert(note, { sql: "u.role = 'admin'", args: [] }, at, actorId, when);
}

/** `toAdminsPerRow` for the users named by a column of `note.from` (e.g. `g.prev`): one note per row, a NULL, banned or acting user gets none. */
export function toUsersPerRow(userCol: string, note: RowNote, when: Sql, at: string, actorId: string): Sql {
  return insert(note, { sql: `u.id = ${userCol}`, args: [] }, at, actorId, when);
}
