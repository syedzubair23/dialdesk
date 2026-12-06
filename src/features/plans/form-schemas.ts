import { SERVICE } from "@/lib/labels";
import { z } from "zod";
import { addDays } from "@/lib/dates";
import { savePlanSchema, snoozePlanSchema, stopPlanSchema } from "./schema";

/** What the plan forms hold (text from inputs). Every rule comes from schema.ts. */
const text = (min: string) => z.string().trim().min(1, min);
const FUTURE = `Last ${SERVICE} can't be in the future`;

export const planFormSchema = (today: string) => z.object({
  kind: savePlanSchema.shape.kind,
  intervalDays: text("Interval is 7 to 365 days").transform(Number).pipe(savePlanSchema.shape.intervalDays),
  price: z.string().trim().transform((s): number | null | undefined => (s === "" ? null : Number(s))).pipe(savePlanSchema.shape.price),
  lastServiceDate: text("Pick a date").pipe(savePlanSchema.shape.lastServiceDate).refine((d) => d <= today, FUTURE),
});

export const stopFormSchema = z.object({ reason: stopPlanSchema.shape.reason });

const RANGE = "Pick a date within 6 months";
export const snoozeFormSchema = (today: string) => z.object({
  until: text("Pick a date").pipe(snoozePlanSchema.shape.until)
    .refine((d) => d > today && d <= addDays(today, 180), RANGE),
});
