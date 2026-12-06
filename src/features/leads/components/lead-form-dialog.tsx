"use client";
import config from "@config";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useFieldArray, useForm, type Control } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FormDialog } from "@/components/form-dialog";
import { FormError } from "@/components/form-error";
import { FieldRow } from "@/components/field-row";
import { SelectField } from "@/components/select-field";
import { PhoneInput } from "@/components/masked-inputs";
import { REGIONS, REGION_LABEL } from "@/lib/regions";
import { inline } from "@/lib/labels";
import { addLead, editLead } from "../actions";
import { leadFormSchema, toFormValues, type EditableLead, type LeadFormParsed, type LeadFormValues } from "../lead-form-schema";

// Radix Select items can't hold "": these sentinels stand for "no region" and "the queue".
const NO_REGION = "__none";
const QUEUE = "__queue";

type Owner = { id: string; name: string };
type Props = {
  open: boolean; onOpenChange: (open: boolean) => void;
  /** Edit this lead; without it the dialog adds a new one. */
  lead?: EditableLead;
  /** Admins adding a lead pick its owner from these (or the queue). Callers' leads are always their own. */
  owners?: Owner[];
};

/** Add a lead by hand, or edit one's details. Duplicates (same reference or number) are refused with a link to the existing lead. */
export function LeadFormDialog({ open, onOpenChange, lead, owners }: Props) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [existing, setExisting] = useState<{ id: number; canOpen: boolean } | null>(null);
  const [owner, setOwner] = useState(QUEUE);
  const form = useForm<LeadFormValues, unknown, LeadFormParsed>({ resolver: zodResolver(leadFormSchema), mode: "onTouched", defaultValues: toFormValues(lead) });
  // FormField expects the input type for both sides; the parsed output differs (zod transform), so widen it here.
  const control = form.control as unknown as Control<LeadFormValues>;
  const phones = useFieldArray({ control, name: "phones" });
  const regionChoices = lead?.region && !(REGIONS as readonly string[]).includes(lead.region) ? [...REGIONS, lead.region] : REGIONS;

  const onValid = async (values: LeadFormParsed) => {
    setError(null); setExisting(null);
    const r = lead
      ? await editLead({ id: lead.id, version: lead.version, lead: values })
      : await addLead({ lead: values, ownerId: owners ? (owner === QUEUE ? null : owner) : undefined });
    if (!r.ok) { setError(r.error); setExisting(r.existing ?? null); return; }
    toast.success(lead ? "Lead saved" : "Lead added");
    onOpenChange(false);
    if (!lead) { form.reset(toFormValues()); router.push(`/leads/${r.id}`); } else router.refresh();
  };

  return (
    <Form {...form}>
      <FormDialog open={open} onOpenChange={onOpenChange} size="lg" onSubmit={form.handleSubmit(onValid)}
        title={lead ? "Edit details" : "Add lead"}
        description={lead ? "Status, owner, follow-ups and call history don't change." : "Needs at least a name, a phone or a reference."}
        footer={<>
          <Button type="button" variant="outline" className="bg-card" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="submit" disabled={form.formState.isSubmitting}>{form.formState.isSubmitting ? "Saving…" : lead ? "Save details" : "Add lead"}</Button>
        </>}>
        <FieldRow control={form.control} name="name" label="Name">{(f) => <Input {...f} maxLength={120} autoComplete="off" />}</FieldRow>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-medium">Phone numbers</legend>
          {phones.fields.map((p, i) => (
            <FormField key={p.id} control={control} name={`phones.${i}.value`} render={({ field }) => (
              <FormItem>
                <div className="flex gap-2">
                  <FormControl><PhoneInput {...field} onChange={field.onChange} aria-label={`Phone ${i + 1}`} /></FormControl>
                  {phones.fields.length > 1 && (
                    <Button type="button" variant="ghost" size="icon" aria-label={`Remove phone ${i + 1}`} onClick={() => phones.remove(i)}><X /></Button>
                  )}
                </div>
              </FormItem>
            )} />
          ))}
          <FormField control={control} name="phones" render={() => <FormItem><FormMessage /></FormItem>} />
          {phones.fields.length < 5 && (
            <Button type="button" variant="ghost" size="sm" className="self-start" onClick={() => phones.append({ value: "" })}><Plus /> Add another number</Button>
          )}
        </fieldset>
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField control={form.control} name="region" label={REGION_LABEL} emptyValue={NO_REGION}>
            <SelectItem value={NO_REGION}>{`No ${inline(REGION_LABEL)}`}</SelectItem>
            {regionChoices.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}
          </SelectField>
          <FieldRow control={form.control} name="size" label={config.size.unit ? `${config.size.label} (${config.size.unit})` : config.size.label}>
            {(f) => <Input {...f} inputMode="decimal" autoComplete="off" onChange={(e) => f.onChange(e.target.value.replace(/[^\d.]/g, ""))} />}
          </FieldRow>
        </div>
        <FieldRow control={form.control} name="location" label="Location">{(f) => <Input {...f} maxLength={300} placeholder="Where the work happens" />}</FieldRow>
        <FieldRow control={form.control} name="address" label="Address">{(f) => <Input {...f} maxLength={300} />}</FieldRow>
        <div className="grid gap-4 sm:grid-cols-2">
          <FieldRow control={form.control} name="reference" label="Reference">{(f) => <Input {...f} maxLength={60} placeholder="Your own id" autoComplete="off" />}</FieldRow>
          <FieldRow control={form.control} name="link" label="Link">{(f) => <Input {...f} maxLength={500} inputMode="url" placeholder="https://" />}</FieldRow>
        </div>
        {owners && (
          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium">Owner</span>
            <OwnerSelect value={owner} onChange={setOwner} owners={owners} />
          </div>
        )}
        <FormError message={error} />
        {existing && (existing.canOpen
          ? <Link href={`/leads/${existing.id}`} className="text-sm font-medium underline underline-offset-4" onClick={() => onOpenChange(false)}>Open the existing lead</Link>
          : <p className="text-sm text-muted-foreground">It belongs to someone else. Ask an admin to move it to you.</p>)}
      </FormDialog>
    </Form>
  );
}

function OwnerSelect({ value, onChange, owners }: { value: string; onChange: (v: string) => void; owners: Owner[] }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label="Owner" className="w-full"><SelectValue /></SelectTrigger>
      <SelectContent position="popper">
        <SelectItem value={QUEUE}>Nobody yet: the call queue</SelectItem>
        {owners.map((o) => <SelectItem key={o.id} value={o.id}>{o.name}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}
