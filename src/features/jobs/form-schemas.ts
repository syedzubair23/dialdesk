import { z } from "zod";
import { addJobSchema, assignSchema, createAssignedSchema, dateField, noteField, reasonField, rescheduleSchema } from "./schema";
import { NOTE_FOR_OTHER, OTHER_REASON, PAST, checkDoneDate } from "./rules";

/** What the job forms hold (text from inputs). Every rule comes from schema.ts and rules.ts. */
const PICK_DATE = "Pick a date";
const filled = z.string().min(1, PICK_DATE).pipe(dateField);
const futureDate = (today: string) => filled.refine((d) => d >= today, PAST);
type Num = number | null | undefined;
/** Text to number, then the server rule for that number (the cast only widens the declared input type). */
const toNumber = <O>(from: z.ZodType<Num, string>, target: z.ZodType<O, number>) => from.pipe(target as unknown as z.ZodType<O, Num>);
const pick = <O>(message: string, target: z.ZodType<O, number>) => toNumber(z.string().min(1, message).transform(Number), target);
const numberOr = <O>(blank: Num, target: z.ZodType<O, Num>) =>
  z.string().trim().transform((s): Num => (s === "" ? blank : Number(s))).pipe(target);

/** The time window select holds a slot id as text, or this for "None" (the job may run any time of day). */
export const NO_WINDOW = "none";
const windowChoice = z.string().min(1).transform((s) => (s === NO_WINDOW ? null : Number(s))).pipe(assignSchema.shape.slotId);
/** A start time that may be left empty (the job stays untimed). */
const optionalTime = z.literal("").or(rescheduleSchema.shape.startTime.unwrap());

export const assignFormSchema = (today: string) => z.object({
  date: futureDate(today),
  startTime: z.string().min(1, "Pick a start time").pipe(assignSchema.shape.startTime),
  durationMinutes: pick("Pick a duration", assignSchema.shape.durationMinutes),
  slotId: windowChoice,
  leadWorkerId: pick("Choose a lead worker", assignSchema.shape.leadWorkerId),
  helpersNeeded: numberOr(0, assignSchema.shape.helpersNeeded),
  helperIds: assignSchema.shape.helperIds,
  allowOffDay: z.boolean(),
});

/** The New job dialog: a customer and a price on top of the assign fields. */
export const newJobFormSchema = (today: string) => assignFormSchema(today).extend({
  leadId: pick("Pick a customer", createAssignedSchema.shape.leadId),
  price: numberOr(null, createAssignedSchema.shape.price),
});

export const doneFormSchema = (today: string, scheduled: string) =>
  z.object({ doneDate: filled }).superRefine((v, ctx) => {
    const problem = checkDoneDate(v.doneDate, scheduled, today);
    if (problem) ctx.addIssue({ code: "custom", path: ["doneDate"], message: problem });
  });

const when = (today: string) => ({
  date: futureDate(today), startTime: optionalTime, slotId: windowChoice,
  durationMinutes: pick("Pick a duration", assignSchema.shape.durationMinutes),
});
export const rescheduleFormSchema = (today: string) => z.object(when(today));

export const addJobFormSchema = (today: string) => z.object({ ...when(today), price: numberOr(null, addJobSchema.shape.price) });

export const cancelFormSchema = (today: string) => z.object({
  reason: reasonField,
  note: noteField,
  rebookDate: z.literal("").or(futureDate(today)),
}).superRefine((v, ctx) => {
  if (v.reason === OTHER_REASON && !v.note.trim()) ctx.addIssue({ code: "custom", path: ["note"], message: NOTE_FOR_OTHER });
});

export type AssignFormValues = z.input<ReturnType<typeof assignFormSchema>>;
export type AssignFormParsed = z.output<ReturnType<typeof assignFormSchema>>;
export type NewJobFormValues = z.input<ReturnType<typeof newJobFormSchema>>;
export type NewJobFormParsed = z.output<ReturnType<typeof newJobFormSchema>>;
