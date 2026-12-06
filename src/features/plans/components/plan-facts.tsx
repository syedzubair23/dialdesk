import { formatMoney } from "@/lib/format";
import { SERVICE } from "@/lib/labels";
import { pickerDate } from "@/lib/date-labels";
import { isSnoozed } from "../rules";
import type { Plan } from "../queries";

/** "$ 2,500", or "Not set". */
const money = (n: number | null) => (n == null ? "Not set" : formatMoney(n));
const date = (d: string | null) => (d ? pickerDate(d) : "Not set");

/** The plan's facts as a label/value list. */
export function PlanFacts({ plan, today }: { plan: Plan; today: string }) {
  const rows: [string, string][] = [
    ["Plan type", plan.kind === "fixed" ? "Fixed plan" : "Decides each time"],
    ["Every", `${plan.interval_days} days`],
    ["Price", money(plan.price)],
    [`Last ${SERVICE}`, date(plan.last_service_date)],
  ];
  if (plan.active) rows.push(["Next due", date(plan.next_due_date)]);
  if (plan.active && isSnoozed(plan.snoozed_until, today)) rows.push(["Snoozed until", date(plan.snoozed_until)]);
  if (!plan.active) rows.push(["Stopped", plan.stopped_reason ?? "No reason on record"]);
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1">
      {rows.map(([k, v]) => (
        <div key={k} className="contents"><dt className="text-muted-foreground">{k}</dt><dd className="font-medium">{v}</dd></div>
      ))}
    </dl>
  );
}
