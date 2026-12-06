import { formatMoney } from "@/lib/format";
import { z } from "zod";
import { isRealDate } from "@/lib/dates";
import { isQuarter } from "@/lib/time";

export const BAD_DATE = "That date does not exist";
export const BAD_JOB = "Check the job details";

const id = z.number().int().positive();
const version = z.number().int().min(0);
const SHAPE = /^\d{4}-\d{2}-\d{2}$/;
export const dateField = z.string().regex(SHAPE, "Pick a date").refine((v) => !SHAPE.test(v) || isRealDate(v), BAD_DATE);
export const priceField = z.number().int().min(0, "Enter a price of 0 or more").max(10_000_000, `The price can't be above ${formatMoney(10_000_000)}`).nullable();

/** Team-time-zone wall-clock `HH:MM` on a quarter hour. */
export const startTimeField = z.string().refine(isQuarter, "Use 15-minute steps");
export const durationField = z.number().int().min(15, "Use 15 minutes to 8 hours").max(480, "Use 15 minutes to 8 hours")
  .multipleOf(15, "Use 15-minute steps");

const crewFields = {
  date: dateField, startTime: startTimeField, durationMinutes: durationField, slotId: id.nullable(), leadWorkerId: id,
  helperIds: z.array(id).max(5, "Up to 5 helpers"), helpersNeeded: z.number().int().min(0, "Helpers needed is 0 to 5").max(5, "Helpers needed is 0 to 5"),
  allowOffDay: z.boolean().optional(),
};
export const assignSchema = z.object({ jobId: id, version, ...crewFields });
export const unassignSchema = z.object({ jobId: id, version });
export const undoDoneSchema = z.object({ jobId: id, version });
export const reasonField = z.string().trim().min(1, "Pick a reason").max(60);
export const noteField = z.string().trim().max(500, "Keep the note under 500 characters");
export const markDoneSchema = z.object({ jobId: id, version, doneDate: dateField });
export const cancelSchema = z.object({
  jobId: id, version, reason: reasonField,
  note: noteField.optional(), rebookDate: dateField.optional(),
});
/** The time stays optional here: a backlog job may go untimed; the write refuses an assigned job without one. */
export const rescheduleSchema = z.object({ jobId: id, version, date: dateField, slotId: id.nullable(),
  startTime: startTimeField.optional(), durationMinutes: durationField.optional() });
export const addJobSchema = z.object({ leadId: id, date: dateField, slotId: id.nullable().optional(), price: priceField.optional(),
  startTime: startTimeField.optional(), durationMinutes: durationField.optional() });
/** A new job booked straight onto the calendar (always timed). */
export const createAssignedSchema = z.object({ leadId: id, ...crewFields, price: priceField });

/** A non-existent calendar date wins over every other message. */
export function jobErrorMessage(error: z.ZodError): string {
  return error.issues.some((i) => i.message === BAD_DATE) ? BAD_DATE : BAD_JOB;
}
