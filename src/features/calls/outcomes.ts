import { localDate, tomorrowAt11Local } from "@/lib/dates";
import type { LeadStatus } from "@/lib/lead-status";

export const OUTCOMES = [
  { value: "no_answer", label: "No answer", needsDate: false },
  { value: "call_back", label: "Call back", needsDate: true },
  { value: "interested", label: "Interested", needsDate: true },
  { value: "booked", label: "Booked", needsDate: true },
  { value: "not_interested", label: "Not interested", needsDate: false },
  { value: "wrong_number", label: "Wrong number", needsDate: false },
  { value: "dnc", label: "Do not call", needsDate: false },
] as const;

export type Outcome = (typeof OUTCOMES)[number]["value"];
export type Applied = { status: LeadStatus | null; dnc: boolean; wrongNumber: boolean; followUpAt: Date | null;
  /** Service day (team time zone) for a booking; the job holds it, so the lead keeps no follow-up. */ bookDate: string | null };

const STATUS: Record<Outcome, LeadStatus | null> = {
  no_answer: "contacted", call_back: "contacted", interested: "interested", booked: "booked",
  not_interested: "not_interested", wrong_number: "not_interested", dnc: null,
};

/** What an outcome does to a lead (design spec, lead lifecycle table). */
export function applyOutcome(outcome: Outcome, followUpAt: Date | undefined, now: Date): Applied {
  const spec = OUTCOMES.find((o) => o.value === outcome)!;
  if (spec.needsDate && !followUpAt) throw new Error("Pick a date");
  const keepsFollowUp = outcome === "no_answer" || (spec.needsDate && outcome !== "booked");
  return {
    status: STATUS[outcome],
    dnc: outcome === "dnc",
    wrongNumber: outcome === "wrong_number",
    followUpAt: keepsFollowUp ? followUpAt ?? tomorrowAt11Local(now) : null,
    bookDate: outcome === "booked" ? localDate(followUpAt!) : null,
  };
}
