import "server-only";
import { db } from "./db";

/** Fixed-window limiter stored in Turso (works across serverless instances). True = allowed. */
export async function rateLimit(key: string, limit: number, windowMs: number, now = new Date()): Promise<boolean> {
  const t = now.getTime();
  const row = await db().get(
    `INSERT INTO rate_limits (key, window_start, count) VALUES (?, ?, 1)
     ON CONFLICT(key) DO UPDATE SET
       count = CASE WHEN window_start <= ? THEN 1 ELSE count + 1 END,
       window_start = CASE WHEN window_start <= ? THEN ? ELSE window_start END
     RETURNING count`,
    [key, t, t - windowMs, t - windowMs, t],
  );
  return Number(row.count) <= limit;
}
