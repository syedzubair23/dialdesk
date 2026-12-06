import { addDays } from "@/lib/dates";

export type PlanKind = "fixed" | "flexible";

/** First due date of a new plan: one interval after the last service. */
export function firstDue(lastService: string, interval: number): string {
  return addDays(lastService, interval);
}

/** Next due date after a job done on doneDate. Fixed plans book their next job on that date; flexible plans do not. */
export function afterDone(plan: { kind: PlanKind; interval_days: number }, doneDate: string): { nextDue: string; createJobOn: string | null } {
  const nextDue = addDays(doneDate, plan.interval_days);
  return { nextDue, createJobOn: plan.kind === "fixed" ? nextDue : null };
}

/** The day the follow-up reminder starts: remindDays before the due date. */
export function reminderStarts(due: string, remindDays: number): string {
  return addDays(due, -remindDays);
}

/** A plan is snoozed while today is strictly before snoozedUntil. */
export function isSnoozed(snoozedUntil: string | null, today: string): boolean {
  return snoozedUntil !== null && today < snoozedUntil;
}

/** Skip one cycle: the next due date moves one interval past the later of nextDue and today. */
export function skipCycle(nextDue: string, interval: number, today: string): string {
  const base = nextDue > today ? nextDue : today;
  return addDays(base, interval);
}
