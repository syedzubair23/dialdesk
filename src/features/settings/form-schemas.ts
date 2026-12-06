import { z } from "zod";
import { fieldSchemas } from "./settings";
import { slotInputSchema, slotTimeError } from "./schema";

/** Settings forms hold text; each rule is the server field schema's. */
const num = (blank: string) => z.string().trim().min(1, blank).transform(Number);

export const repeatFormSchema = z.object({
  defaultIntervalDays: num("Use 7 to 365 days").pipe(fieldSchemas.defaultIntervalDays),
  remindDaysBefore: num("Use 0 to 30 days").pipe(fieldSchemas.remindDaysBefore),
});

export const calendarHoursFormSchema = z.object({
  dayStart: fieldSchemas.dayStart,
  dayEnd: fieldSchemas.dayEnd,
  defaultDurationMinutes: num("Pick a length").pipe(fieldSchemas.defaultDurationMinutes),
});

export const slotFormSchema = slotInputSchema.omit({ id: true }).superRefine((v, ctx) => {
  const problem = slotTimeError(v.start_time, v.end_time);
  if (problem) ctx.addIssue({ code: "custom", path: ["end_time"], message: problem });
});

/** The first problem with a list setting, or null when it is valid. */
export function listProblem(key: "snoozeOptions" | "cancelReasons", value: unknown): string | null {
  const parsed = fieldSchemas[key].safeParse(value);
  return parsed.success ? null : (parsed.error.issues[0]?.message ?? "Check the list");
}
