import { z } from "zod";
import { durationField, startTimeField } from "@/features/jobs/schema";
import { OUTCOMES } from "./outcomes";

export const logOutcomeSchema = z.object({
  leadId: z.number().int().positive(),
  version: z.number().int().min(0),
  outcome: z.enum(OUTCOMES.map((o) => o.value) as [string, ...string[]]),
  note: z.string().trim().max(1000).optional(),
  followUpAt: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/).optional(),
  slotId: z.number().int().positive().optional(), // only for booked
  startTime: startTimeField.optional(), // only for booked: without it the job waits untimed
  durationMinutes: durationField.optional(),
});

export type LogOutcomeInput = z.infer<typeof logOutcomeSchema>;
