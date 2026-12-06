import "server-only";
import { cache } from "react";
import { db } from "@/lib/db";
import { endOfTodayLocal, localDate } from "@/lib/dates";
import { sqlZoneModifier } from "@/lib/zone";
import type { SessionUser } from "@/lib/guard-core";
import { toLead } from "@/lib/lead";
import { getSettings } from "@/features/settings/queries";
import { COUNT_SQL, LIST_SQL } from "./sql";
import type { FollowUpItem, FollowUpReason } from "./types";

const REASONS: Record<number, FollowUpReason> = { 1: "call_back", 2: "confirm_service", 3: "service_due" };

// One settings read per request, shared by the layout badge and the page.
const remindDays = cache(async () => (await getSettings()).remindDaysBefore);

async function params(user: SessionUser, now: Date) {
  return [user.id, user.role === "admin" ? 1 : 0, localDate(now), endOfTodayLocal(now).toISOString(), await remindDays(), sqlZoneModifier(now)];
}

/** Who to contact today: one row per lead with the reason, overdue first. `unowned` is filled for admins only. */
export async function dueItems(user: SessionUser, now = new Date()): Promise<{ mine: FollowUpItem[]; unowned: FollowUpItem[] }> {
  const rows = await db().all(LIST_SQL, await params(user, now));
  const out = { mine: [] as FollowUpItem[], unowned: [] as FollowUpItem[] };
  for (const r of rows) {
    const item = { lead: toLead(r), reason: REASONS[Number(r._rank)], due: String(r._due),
      jobId: r._job_id === null ? null : Number(r._job_id),
      planVersion: r._plan_version == null ? null : Number(r._plan_version) };
    out[r._bucket === "mine" ? "mine" : "unowned"].push(item);
  }
  return out;
}

/** The sidebar badge: the same rows, counted. */
export async function dueCount(user: SessionUser, now = new Date()): Promise<number> {
  const row = await db().get(COUNT_SQL, await params(user, now));
  return Number(row?.n ?? 0);
}
