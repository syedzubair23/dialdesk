import "server-only";
import { db } from "@/lib/db";
import { localDate, startOfTodayLocal } from "@/lib/dates";
import { sqlZoneModifier } from "@/lib/zone";
import { OUTCOMES } from "@/features/calls/outcomes";
import type { LeadStatus } from "@/lib/lead-status";

export type Numbers = {
  callsToday: { userId: string; userName: string | null; count: number }[];
  recentCalls: { day: string; count: number }[];
  outcomesToday: { label: string; count: number }[];
  byStatus: Partial<Record<LeadStatus | "dnc", number>>;
};

export async function numbers(now = new Date()): Promise<Numbers> {
  const today = startOfTodayLocal(now);
  const start = new Date(today);
  start.setUTCDate(start.getUTCDate() - 6);
  const [calls, statuses, activity] = await Promise.all([
    db().all(
      `SELECT c.user_id AS userId, u.name AS userName, COUNT(*) AS count FROM calls c LEFT JOIN user u ON u.id = c.user_id
        WHERE c.created_at >= ? GROUP BY c.user_id ORDER BY count DESC`,
      [today.toISOString()],
    ),
    db().all("SELECT CASE WHEN dnc = 1 THEN 'dnc' ELSE status END AS s, COUNT(*) AS n FROM leads GROUP BY s"),
    db().all(
      `SELECT date(created_at, ?) AS day, outcome, COUNT(*) AS count
        FROM calls WHERE created_at >= ? AND created_at <= ? GROUP BY day, outcome`,
      [sqlZoneModifier(now), start.toISOString(), now.toISOString()],
    ),
  ]);
  const recentCalls = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(start);
    date.setUTCDate(date.getUTCDate() + i);
    const day = localDate(date);
    return { day, count: activity.filter((row) => row.day === day).reduce((sum, row) => sum + Number(row.count), 0) };
  });
  const todayCounts = new Map(activity.filter((row) => row.day === localDate(now))
    .map((row) => [row.outcome, Number(row.count)]));
  return {
    recentCalls,
    outcomesToday: OUTCOMES.map(({ value, label }) => ({ label, count: todayCounts.get(value) ?? 0 })),
    callsToday: calls.map((c) => ({ userId: String(c.userId), userName: c.userName ?? null, count: Number(c.count) })),
    byStatus: Object.fromEntries(statuses.map((r) => [r.s, Number(r.n)])),
  };
}
