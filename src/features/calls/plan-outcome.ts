import { SERVICE } from "@/lib/labels";
import { localDate } from "@/lib/dates";
import type { SessionUser } from "@/lib/guard-core";
import type { Outcome } from "./outcomes";

type Statement = { sql: string; args: (string | number | null)[] };

const LOGGED = "EXISTS (SELECT 1 FROM calls WHERE lead_id = ? AND user_id = ? AND created_at = ? AND outcome = ?)";
const ACTIVE_PLAN = "EXISTS (SELECT 1 FROM service_plans WHERE lead_id = ? AND active = 1)";
const UNCONFIRMED_PLAN_JOB = "lead_id = ? AND source = 'plan' AND confirmed_at IS NULL AND status IN ('backlog','assigned')";
const SKIPPED = "Customer cancelled";

/** What a call outcome does to the lead's active repeat-service plan; every statement waits for this call's row. */
export function planOutcomeStatements(user: SessionUser, leadId: number, outcome: Outcome, followUpAt: Date | null, nowIso: string, now: Date): Statement[] {
  const logged = [leadId, user.id, nowIso, outcome];
  const bump = "version = version + 1, updated_at = ?";
  const where = `lead_id = ? AND active = 1 AND ${LOGGED}`;
  if (outcome === "booked") {
    return [{ sql: `UPDATE service_plans SET snoozed_until = NULL, ${bump} WHERE ${where}`, args: [nowIso, leadId, ...logged] }];
  }
  if (outcome === "no_answer" || outcome === "call_back" || outcome === "interested") {
    return [{ sql: `UPDATE service_plans SET snoozed_until = ?, ${bump} WHERE ${where}`,
      args: [followUpAt ? localDate(followUpAt) : null, nowIso, leadId, ...logged] }];
  }
  if (outcome !== "not_interested") return [];
  const guard = `${ACTIVE_PLAN} AND ${LOGGED}`;
  const SKIP_NOTE = `Skipped this ${SERVICE}`;
  return [
    { sql: `UPDATE jobs SET status = 'cancelled', cancel_reason = ?, cancel_note = ?, version = version + 1, updated_at = ?
             WHERE ${UNCONFIRMED_PLAN_JOB} AND ${guard}`,
      args: [SKIPPED, SKIP_NOTE, nowIso, leadId, leadId, ...logged] },
    { sql: `INSERT INTO job_events (job_id, user_id, kind, detail, created_at)
            SELECT id, ?, 'cancelled', json_object('reason', ?, 'note', ?), ? FROM jobs
             WHERE lead_id = ? AND source = 'plan' AND status = 'cancelled' AND cancel_reason = ? AND updated_at = ? AND ${guard}`,
      args: [user.id, SKIPPED, SKIP_NOTE, nowIso, leadId, SKIPPED, nowIso, leadId, ...logged] },
    // skipCycle (plans/rules.ts) in SQL: one interval past the later of the due date and today
    { sql: `UPDATE service_plans SET next_due_date = date(MAX(COALESCE(next_due_date, ?), ?), '+' || interval_days || ' days'),
                   snoozed_until = NULL, ${bump} WHERE ${where}`,
      args: [localDate(now), localDate(now), nowIso, leadId, ...logged] },
  ];
}
