import { SERVICE } from "@/lib/labels";
import "server-only";
import { db } from "@/lib/db";
import { isRealDate, localDate } from "@/lib/dates";
import type { SessionUser } from "@/lib/guard-core";
import type { Result } from "@/lib/result";
import { LEAD_OK, STALE, leadOkArgs, whyNot } from "./access";
import { planJob } from "./plan-job";
import { firstDue, type PlanKind } from "./rules";

export type SavePlanInput = { leadId: number; leadVersion: number; planVersion?: number; kind: PlanKind; intervalDays: number;
  price?: number | null; lastServiceDate: string };

// The plan write runs only when this batch bumped the lead (id, new version, this write's timestamp).
const LEAD_APPLIED = "EXISTS (SELECT 1 FROM leads WHERE id = ? AND version = ? AND updated_at = ?)";
// Creating needs no plan yet; editing needs the plan at the version the user saw.
const PLAN_STATE = (edit: boolean) => edit ? "EXISTS (SELECT 1 FROM service_plans WHERE lead_id = ? AND version = ?)"
  : "NOT EXISTS (SELECT 1 FROM service_plans WHERE lead_id = ?)";

/** Create, edit or reactivate a plan in one guarded batch; the lead moves to 'recurring'. */
export async function savePlan(user: SessionUser, input: SavePlanInput, now = new Date()): Promise<Result> {
  const today = localDate(now);
  if (!isRealDate(input.lastServiceDate) || input.lastServiceDate > today) return { ok: false, error: `Last ${SERVICE} can't be in the future` };
  const refused = await whyNot(user, input.leadId);
  if (refused) return { ok: false, error: refused };
  const at = now.toISOString();
  const { leadId, leadVersion, planVersion } = input;
  const edit = planVersion !== undefined;
  const due = firstDue(input.lastServiceDate, input.intervalDays);
  await db().batch([
    { sql: `UPDATE leads SET status = 'recurring', version = version + 1, updated_at = ?
             WHERE id = ? AND version = ? AND ${LEAD_OK} AND ${PLAN_STATE(edit)}`,
      args: [at, leadId, leadVersion, ...leadOkArgs(user, leadId), leadId, ...(edit ? [planVersion] : [])] },
    { sql: `INSERT INTO service_plans (lead_id, kind, interval_days, price, last_service_date, next_due_date, active, snoozed_until,
              stopped_reason, created_at, updated_at, version)
            SELECT ?, ?, ?, ?, ?, ?, 1, NULL, NULL, ?, ?, 0 WHERE ${LEAD_APPLIED}
            ON CONFLICT(lead_id) DO UPDATE SET kind = excluded.kind, interval_days = excluded.interval_days, price = excluded.price,
              next_due_date = CASE WHEN service_plans.interval_days != excluded.interval_days
                OR service_plans.last_service_date IS NOT excluded.last_service_date THEN excluded.next_due_date ELSE service_plans.next_due_date END,
              last_service_date = excluded.last_service_date, active = 1, stopped_reason = NULL,
              snoozed_until = CASE WHEN service_plans.active = 0 THEN NULL ELSE service_plans.snoozed_until END,
              updated_at = excluded.updated_at, version = service_plans.version + 1
            WHERE service_plans.version = ?`,
      args: [leadId, input.kind, input.intervalDays, input.price ?? null, input.lastServiceDate, due, at, at,
        leadId, leadVersion + 1, at, planVersion ?? -1] },
    ...(input.kind === "fixed" ? planJob(user.id, leadId, today, at) : []),
  ], "immediate");
  return confirm(user, leadId, leadVersion + 1, at);
}

async function confirm(user: SessionUser, leadId: number, version: number, at: string): Promise<Result> {
  const lead = await db().get("SELECT version, updated_at FROM leads WHERE id = ?", [leadId]);
  const plan = await db().get("SELECT updated_at FROM service_plans WHERE lead_id = ?", [leadId]);
  if (lead && plan && Number(lead.version) === version && lead.updated_at === at && plan.updated_at === at) return { ok: true };
  return { ok: false, error: (await whyNot(user, leadId)) ?? STALE };
}
