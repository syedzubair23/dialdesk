import { z } from "zod";
import { workerInputSchema } from "./schema";

const f = workerInputSchema.shape;

/** What the worker form holds (text from inputs). Every rule comes from the server schema. */
export const workerFormSchema = z.object({
  name: f.name,
  phone: f.phone,
  id_number: f.id_number,
  area: f.area,
  region: f.region,
  notes: f.notes,
  dailyRate: z.string().trim().transform((s): number | null | undefined => (s === "" ? null : Number(s))).pipe(f.dailyRate),
  slots: f.slots,
});

export type WorkerFormValues = z.input<typeof workerFormSchema>;
export type WorkerFormParsed = z.output<typeof workerFormSchema>;
