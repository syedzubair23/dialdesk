import { z } from "zod";
import { leadInputSchema } from "./lead-input";

/** What the Add lead / Edit details form holds (text from inputs); every rule comes from the server schema. */
export const leadFormSchema = z.object({
  name: z.string(), reference: z.string(), address: z.string(), location: z.string(), region: z.string(),
  size: z.string().trim(), link: z.string(), phones: z.array(z.object({ value: z.string() })),
}).transform((v) => {
  // Empty text is null, as the server schema's input expects (it trims and checks lengths itself).
  const t = (x: string): string | null => x || null;
  return { name: t(v.name), reference: t(v.reference), address: t(v.address), location: t(v.location), region: t(v.region), link: t(v.link),
    phones: v.phones.map((p) => p.value), size: v.size === "" ? null : Number(v.size) };
})
  .pipe(leadInputSchema);

export type LeadFormValues = z.input<typeof leadFormSchema>;
export type LeadFormParsed = z.output<typeof leadFormSchema>;

export type EditableLead = {
  id: number; version: number; name: string | null; phones: string[]; consumer_ref: string | null; mailing_address: string | null;
  site_location: string | null; region: string | null; size: number | null; source_url: string | null;
};

export const toFormValues = (lead?: EditableLead): LeadFormValues => ({
  name: lead?.name ?? "", reference: lead?.consumer_ref ?? "", address: lead?.mailing_address ?? "", location: lead?.site_location ?? "",
  region: lead?.region ?? "", size: lead?.size == null ? "" : String(lead.size), link: lead?.source_url ?? "",
  phones: (lead?.phones.length ? lead.phones : [""]).map((value) => ({ value })),
});
