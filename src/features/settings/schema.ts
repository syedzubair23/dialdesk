import { z } from "zod";
import { settingsSchema } from "./settings";

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const BAD_TIME = "Use HH:MM (24-hour)";
const BAD_ORDER = "End must be after start";

export const slotInputSchema = z.object({
  id: z.number().int().positive().optional(),
  label: z.string().trim().min(1, "Check the slot").max(30, "Check the slot"),
  start_time: z.string().regex(TIME, BAD_TIME),
  end_time: z.string().regex(TIME, BAD_TIME),
  active: z.boolean(),
});

export type SlotInput = z.infer<typeof slotInputSchema>;

/** Business rule shared by the action and the query: HH:MM strings compare in time order. */
export function slotTimeError(start: string, end: string): string | null {
  if (!TIME.test(start) || !TIME.test(end)) return BAD_TIME;
  return end > start ? null : BAD_ORDER;
}

export const settingsPatchSchema = settingsSchema.partial().strict();

export function settingsErrorMessage(error: z.ZodError): string {
  const other = error.issues.some((i) => i.path[0] === "cancelReasons" && i.message === 'Must include "Other"');
  return other ? "Keep the Other reason" : "Check the settings";
}
