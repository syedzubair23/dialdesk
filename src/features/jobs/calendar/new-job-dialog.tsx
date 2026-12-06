"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { FieldRow, type AnyControl } from "@/components/field-row";
import { FormDialog } from "@/components/form-dialog";
import { Form, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { FormError } from "@/components/form-error";
import { Label } from "@/components/ui/label";
import { MoneyInput } from "@/components/masked-inputs";
import type { Slot } from "@/features/settings/queries";
import type { ScheduleWorker } from "@/features/workers/schedule-worker";
import { createAssigned } from "../actions";
import { CrewFields, useCrew } from "../components/crew-fields";
import { NO_WINDOW, newJobFormSchema, type AssignFormParsed, type NewJobFormParsed, type NewJobFormValues } from "../form-schemas";
import type { LeadPick } from "../lead-search";
import type { Occupation } from "../occupations";
import type { ScheduleTimes } from "../schedule-times";
import { CustomerCombobox } from "./customer-combobox";
import type { Placement } from "./drop-plan";

/** Per browser: the worker the New job dialog starts with. */
export const DEFAULT_WORKER_KEY = "crm.defaultWorker";

function storedWorker(workers: ScheduleWorker[]): string {
  try {
    const id = localStorage.getItem(DEFAULT_WORKER_KEY) ?? "";
    return workers.some((w) => String(w.id) === id) ? id : "";
  } catch {
    return "";
  }
}
function rememberWorker(id: number) {
  try { localStorage.setItem(DEFAULT_WORKER_KEY, String(id)); } catch { /* private mode: nothing to remember */ }
}

type Props = {
  /** Where the click or drag landed; the toolbar button leaves it out (no time yet). */
  at: Placement | null;
  workers: ScheduleWorker[]; slots: Slot[]; occupations: Occupation[]; times: ScheduleTimes; today: string;
  open: boolean; onOpenChange: (open: boolean) => void;
};

/** A new job booked straight onto the calendar: customer, when, crew and price in one step. */
export function NewJobDialog({ at, workers, slots, occupations, times, today, open, onOpenChange }: Props) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [customer, setCustomer] = useState<LeadPick | null>(null);
  const [remember, setRemember] = useState(false);
  const schema = useMemo(() => newJobFormSchema(today), [today]);
  const form = useForm<NewJobFormValues, unknown, NewJobFormParsed>({
    resolver: zodResolver(schema), mode: "onTouched",
    defaultValues: {
      leadId: "", date: at?.date ?? today, startTime: at?.startTime ?? "", durationMinutes: String(at?.durationMinutes ?? times.defaultDurationMinutes),
      slotId: NO_WINDOW, leadWorkerId: storedWorker(workers), helperIds: [], helpersNeeded: "0", allowOffDay: false, price: "",
    },
  });
  // The crew fields only touch the assign half of this form.
  const crewForm = form as unknown as Parameters<typeof useCrew>[0];
  const ctx = { workers, slots, occupations, times, today, jobId: 0 };
  const crew = useCrew(crewForm, ctx);

  const submit = form.handleSubmit(async ({ leadId, price, ...v }) => {
    const { input, problem } = crew.check(v as AssignFormParsed, ctx);
    if (problem) return setError(problem);
    const r = await createAssigned({ leadId, ...input, price });
    if (!r.ok) { router.refresh(); return setError(r.error); }
    if (remember) rememberWorker(input.leadWorkerId);
    toast.success(`Job booked for ${customer?.name ?? "the customer"}`);
    onOpenChange(false);
    router.refresh();
  });

  return (
    <Form {...form}>
      <FormDialog open={open} onOpenChange={onOpenChange} size="lg" onSubmit={submit} title="New job"
        description="Book a customer onto the calendar with their crew. Workers on another job then can't be picked."
        footer={<>
          <Button type="button" variant="outline" className="bg-card" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="submit" disabled={form.formState.isSubmitting}>{form.formState.isSubmitting ? "Booking…" : "Book job"}</Button>
        </>}>
        <FormField control={form.control as AnyControl<NewJobFormValues>} name="leadId" render={({ field, fieldState }) => (
          <FormItem>
            <FormLabel>Customer</FormLabel>
            <CustomerCombobox value={customer} invalid={!!fieldState.error} onBlur={field.onBlur}
              onChange={(l) => { setCustomer(l); field.onChange(String(l.id)); }} />
            <FormMessage />
          </FormItem>
        )} />
        <CrewFields form={crewForm} crew={crew} workers={workers} slots={slots} times={times} today={today} region={customer?.region ?? null} />
        <Label className="min-h-10 font-normal md:min-h-8">
          <Checkbox checked={remember} onCheckedChange={(on) => setRemember(on === true)} />Remember this lead worker as my default
        </Label>
        <FieldRow control={form.control} name="price" label="Price (optional)" className="w-44">
          {(f) => <MoneyInput {...f} onChange={f.onChange} max={10_000_000} />}
        </FieldRow>
        <FormError message={error} />
      </FormDialog>
    </Form>
  );
}
