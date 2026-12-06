import { formatMoney } from "@/lib/format";
import { z } from "zod";

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const leadId = z.number().int().positive();
const version = z.number().int().min(0);

export const savePlanSchema = z.object({
  leadId, leadVersion: version, planVersion: version.optional(),
  kind: z.enum(["fixed", "flexible"]),
  intervalDays: z.number().int("Interval is 7 to 365 days").min(7, "Interval is 7 to 365 days").max(365, "Interval is 7 to 365 days"),
  price: z.number().int().min(0, "Enter a price of 0 or more").max(10_000_000, `The price can't be above ${formatMoney(10_000_000)}`).nullish(),
  lastServiceDate: date,
});

const REASON = "Give a reason (up to 120 characters)";
export const stopPlanSchema = z.object({ leadId, planVersion: version, reason: z.string().trim().min(1, REASON).max(120, REASON) });
export const snoozePlanSchema = z.object({ leadId, planVersion: version, until: date });
