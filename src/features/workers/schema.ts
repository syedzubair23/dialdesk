import config from "@config";
import { REGION_LABEL } from "@/lib/regions";
import { formatMoney } from "@/lib/format";
import { inline } from "@/lib/labels";
import { z } from "zod";
import { REGIONS } from "@/lib/regions";
import { whatsappHref } from "@/lib/phones";

const ID_ERROR = `Check the ${config.worker.idLabel}`;

const slot = z.object({ weekday: z.number().int().min(0).max(6), slotId: z.number().int().positive() });

export const workerInputSchema = z.object({
  name: z.string().trim().min(2, "Enter the worker's name").max(80, "Keep the name under 80 characters"),
  phone: z.string().trim().refine((p) => whatsappHref(p) !== null, config.phone.mobileHint),
  id_number: (config.worker.idFormat === "cnic"
    ? z.string().trim().regex(/^\d{5}-?\d{7}-?\d$/, ID_ERROR)
    : z.string().trim().max(40, ID_ERROR)).or(z.literal("")).nullish(),
  area: z.string().trim().max(80, "Keep the area under 80 characters").nullish(),
  region: z.string().refine((d) => d === "" || (REGIONS as readonly string[]).includes(d), `Pick a ${inline(REGION_LABEL)} from the list`).nullish()
    .transform((d) => d || null),
  dailyRate: z.number().int().min(0, "Enter a daily rate of 0 or more").max(100_000, `The daily rate can't be above ${formatMoney(100_000)}`).nullish(),
  notes: z.string().trim().max(1000, "Keep the notes under 1000 characters").nullish(),
  slots: z.array(slot).max(14 * 8).default([]).transform((all) => {
    const seen = new Set<string>();
    return all.filter((s) => !seen.has(`${s.weekday}:${s.slotId}`) && Boolean(seen.add(`${s.weekday}:${s.slotId}`)));
  }),
});

export type WorkerInput = z.infer<typeof workerInputSchema>;

export const saveWorkerSchema = workerInputSchema.extend({
  id: z.number().int().positive().optional(),
  version: z.number().int().min(0).optional(),
});

export const toggleWorkerSchema = z.object({
  id: z.number().int().positive(),
  version: z.number().int().min(0),
  active: z.boolean(),
});

/** First failing field decides the message the admin sees. */
export function workerErrorMessage(error: z.ZodError): string {
  const field = error.issues[0]?.path[0];
  if (field === "phone") return config.phone.mobileHint;
  if (field === "id_number") return ID_ERROR;
  if (field === "region") return `Pick a ${inline(REGION_LABEL)} from the list`;
  return "Check the worker details";
}
