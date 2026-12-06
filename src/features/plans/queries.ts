import "server-only";
import { db } from "@/lib/db";
import type { PlanKind } from "./rules";

export type Plan = { lead_id: number; kind: PlanKind; interval_days: number; price: number | null; last_service_date: string | null;
  next_due_date: string | null; active: boolean; snoozed_until: string | null; stopped_reason: string | null; version: number };

export async function getPlan(leadId: number): Promise<Plan | null> {
  const r = await db().get("SELECT * FROM service_plans WHERE lead_id = ?", [leadId]);
  if (!r) return null;
  const text = (v: unknown) => (v == null ? null : String(v));
  return { lead_id: Number(r.lead_id), kind: String(r.kind) as PlanKind, interval_days: Number(r.interval_days),
    price: r.price == null ? null : Number(r.price), last_service_date: text(r.last_service_date), next_due_date: text(r.next_due_date),
    active: Number(r.active) === 1, snoozed_until: text(r.snoozed_until), stopped_reason: text(r.stopped_reason), version: Number(r.version) };
}

export { savePlan } from "./save";
export { snoozePlan, stopPlan } from "./stop";
