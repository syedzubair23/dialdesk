import { z } from "zod";
import { cleanPhone } from "@/features/import/parse";

/** Phones as typed → cleaned, de-duplicated by digits, empties dropped. */
const phones = z.array(z.string().max(40)).max(5, "Up to 5 numbers").transform((list, ctx) => {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of list) {
    const p = cleanPhone(raw);
    const digits = p.replace(/\D/g, "");
    if (!digits) continue;
    if (digits.length < 6 || digits.length > 15) { ctx.addIssue({ code: "custom", message: `Check the number ${raw.trim()}` }); return z.NEVER; }
    if (!seen.has(digits)) { seen.add(digits); out.push(p); }
  }
  return out;
});

/** Text or null (the form sends values it already cleaned, so a parsed value must parse again). Empty becomes null. */
const text = (max: number) => z.string().trim().max(max, `Keep it under ${max} characters`).nullable().transform((v) => v || null);

/** What the Add lead / Edit details modal sends. Server-checked; the form mirrors it in lead-form-schema.ts. */
export const leadInputSchema = z.object({
  name: text(120),
  phones,
  reference: text(60),
  address: text(300),
  location: text(300),
  region: text(60),
  size: z.number().min(0, "Size can't be negative").max(1_000_000_000).nullable(),
  link: text(500).refine((v) => v == null || /^https?:\/\/\S+$/i.test(v), "A link starts with http:// or https://"),
}).refine((v) => v.name || v.phones.length || v.reference, { message: "Give at least a name, a phone or a reference", path: ["name"] });

export type LeadInput = z.infer<typeof leadInputSchema>;

export const createLeadSchema = z.object({ lead: leadInputSchema, ownerId: z.string().min(1).max(64).nullable().optional() });
export const updateLeadSchema = z.object({ id: z.number().int().positive(), version: z.number().int().min(0), lead: leadInputSchema });
