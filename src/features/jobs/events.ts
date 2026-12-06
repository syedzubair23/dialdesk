import "server-only";
import { db } from "@/lib/db";

export type JobEvent = { id: number; kind: string; detail: Record<string, unknown>; user_id: string;
  user_name: string | null; created_at: string };

export type EventKind = "created" | "assigned" | "unassigned" | "rescheduled" | "done" | "undo_done" | "cancelled"
  | "rebooked" | "confirmed" | "price_changed";

/** True only when this very batch bumped the job (id, expected new version, this write's timestamp). */
export const APPLIED = "EXISTS (SELECT 1 FROM jobs WHERE id = ? AND version = ? AND updated_at = ?)";

export type Guard = [jobId: number, newVersion: number, at: string];

/** An event row for `jobId` that is written only if the guarded job update in the same batch applied. */
export function eventStatement(jobId: number, userId: string, kind: EventKind, detail: Record<string, unknown>, guard: Guard) {
  return {
    sql: `INSERT INTO job_events (job_id, user_id, kind, detail, created_at) SELECT ?, ?, ?, ?, ? WHERE ${APPLIED}`,
    args: [jobId, userId, kind, JSON.stringify(detail), guard[2], ...guard],
  };
}

export async function jobEvents(jobId: number): Promise<JobEvent[]> {
  const rows = await db().all(
    `SELECT e.id, e.kind, e.detail, e.user_id, u.name AS user_name, e.created_at
       FROM job_events e LEFT JOIN user u ON u.id = e.user_id WHERE e.job_id = ? ORDER BY e.id`, [jobId]);
  return rows.map((r) => ({
    id: Number(r.id), kind: String(r.kind), detail: parseDetail(r.detail), user_id: String(r.user_id),
    user_name: (r.user_name as string | null) ?? null, created_at: String(r.created_at),
  }));
}

function parseDetail(value: unknown): Record<string, unknown> {
  try {
    const parsed = JSON.parse(String(value));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}
