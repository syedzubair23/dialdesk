import "server-only";
import { db } from "@/lib/db";
import { logError } from "@/lib/redact";
import type { NotificationKind } from "./kinds";

export type NotificationItem = { id: number; kind: NotificationKind; title: string; href: string | null; createdAt: string; read: boolean };

export const UNREAD_SQL = "SELECT COUNT(*) AS n FROM (SELECT 1 FROM notifications WHERE user_id = ? AND read_at IS NULL LIMIT 100)";
export const LIST_SQL = `SELECT id, kind, title, href, created_at, read_at FROM notifications WHERE user_id = ?
      ORDER BY created_at DESC, id DESC LIMIT ?`;

/** Unread rows, capped at 100 so the count stays a short index range however much has piled up. 0 if the read fails: the bell must never break a page. */
export async function unreadCount(userId: string): Promise<number> {
  try {
    const row = await db().get(UNREAD_SQL, [userId]);
    return Number(row?.n ?? 0);
  } catch (e) {
    logError("unreadCount", e);
    return 0;
  }
}

export async function listNotifications(userId: string, limit = 20): Promise<NotificationItem[]> {
  const rows = await db().all(LIST_SQL, [userId, limit]);
  return rows.map((r) => ({ id: Number(r.id), kind: r.kind as NotificationKind, title: String(r.title),
    href: r.href == null ? null : String(r.href), createdAt: String(r.created_at), read: r.read_at != null }));
}

/** Scoped to the owner: another user's id changes nothing. */
export async function markRead(userId: string, id: number, at: string): Promise<void> {
  await db().run("UPDATE notifications SET read_at = ? WHERE id = ? AND user_id = ? AND read_at IS NULL", [at, id, userId]);
}

export async function markAllRead(userId: string, at: string): Promise<void> {
  await db().run("UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL", [at, userId]);
}
