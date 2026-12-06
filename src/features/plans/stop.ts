import "server-only";
import { db } from "@/lib/db";
import { addDays, isRealDate, localDate } from "@/lib/dates";
import type { SessionUser } from "@/lib/guard-core";
import type { Result } from "@/lib/result";
import { LEAD_OK, STALE, leadOkArgs, whyNot } from "./access";

async function settle(user: SessionUser, leadId: number, version: number, at: string): Promise<Result> {
  const plan = await db().get("SELECT version, updated_at FROM service_plans WHERE lead_id = ?", [leadId]);
  if (plan && Number(plan.version) === version + 1 && plan.updated_at === at) return { ok: true };
  return { ok: false, error: (await whyNot(user, leadId)) ?? STALE };
}

/** Stop a plan. Its unconfirmed plan jobs stay on the schedule; they are counted so the UI can say so. */
export async function stopPlan(user: SessionUser, input: { leadId: number; planVersion: number; reason: string },
  now = new Date()): Promise<Result & { openJobs?: number }> {
  const reason = input.reason.trim();
  if (reason.length < 1 || reason.length > 120) return { ok: false, error: "Give a reason (up to 120 characters)" };
  const refused = await whyNot(user, input.leadId);
  if (refused) return { ok: false, error: refused };
  const at = now.toISOString();
  await db().batch([
    { sql: `UPDATE service_plans SET active = 0, stopped_reason = ?, version = version + 1, updated_at = ?
             WHERE lead_id = ? AND version = ? AND active = 1 AND ${LEAD_OK}`,
      args: [reason, at, input.leadId, input.planVersion, ...leadOkArgs(user, input.leadId)] },
    { sql: `UPDATE leads SET status = 'booked', version = version + 1, updated_at = ? WHERE id = ? AND status = 'recurring'
             AND EXISTS (SELECT 1 FROM service_plans WHERE lead_id = ? AND version = ? AND updated_at = ?)`,
      args: [at, input.leadId, input.leadId, input.planVersion + 1, at] },
  ], "immediate");
  const result = await settle(user, input.leadId, input.planVersion, at);
  if (!result.ok) return result;
  const row = await db().get(`SELECT COUNT(*) AS n FROM jobs WHERE lead_id = ? AND source = 'plan'
    AND status IN ('backlog','assigned') AND confirmed_at IS NULL`, [input.leadId]);
  return { ok: true, openJobs: Number(row?.n ?? 0) };
}

/** Hide the plan's reminders until a date within the next six months. */
export async function snoozePlan(user: SessionUser, input: { leadId: number; planVersion: number; until: string },
  now = new Date()): Promise<Result> {
  const today = localDate(now);
  if (!isRealDate(input.until) || input.until <= today || input.until > addDays(today, 180)) return { ok: false, error: "Pick a date within 6 months" };
  const refused = await whyNot(user, input.leadId);
  if (refused) return { ok: false, error: refused };
  const at = now.toISOString();
  await db().batch([
    { sql: `UPDATE service_plans SET snoozed_until = ?, version = version + 1, updated_at = ?
             WHERE lead_id = ? AND version = ? AND active = 1 AND ${LEAD_OK}`,
      args: [input.until, at, input.leadId, input.planVersion, ...leadOkArgs(user, input.leadId)] },
  ], "immediate");
  return settle(user, input.leadId, input.planVersion, at);
}
