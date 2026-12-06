"use client";
import { SERVICE } from "@/lib/labels";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/date-picker";
import { FieldRow } from "@/components/field-row";
import { FormDialog } from "@/components/form-dialog";
import { FormError } from "@/components/form-error";
import { Form } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { MoneyInput } from "@/components/masked-inputs";
import { SelectItem } from "@/components/ui/select";
import { SelectField } from "@/components/select-field";
import { savePlanAction } from "../actions";
import { planFormSchema } from "../form-schemas";
import type { Plan } from "../queries";

type Props = {
  open: boolean; onOpenChange: (open: boolean) => void;
  leadId: number; leadVersion: number; plan: Plan | null; defaultInterval: number; today: string;
};

/** Create, edit or restart a repeat plan. Mount it while open so the fields start fresh each time. */
export function PlanDialog({ open, onOpenChange, leadId, leadVersion, plan, defaultInterval, today }: Props) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const schema = useMemo(() => planFormSchema(today), [today]);
  const form = useForm({ resolver: zodResolver(schema), mode: "onTouched", defaultValues: {
    kind: plan?.kind ?? "flexible", intervalDays: String(plan?.interval_days ?? defaultInterval),
    price: plan?.price == null ? "" : String(plan.price), lastServiceDate: plan?.last_service_date ?? today } });
  const busy = form.formState.isSubmitting;
  const title = !plan ? "Start a repeat plan" : plan.active ? "Edit plan" : "Start service again";

  const submit = form.handleSubmit(async (v) => {
    setError(null);
    const r = await savePlanAction({ leadId, leadVersion, planVersion: plan?.version, ...v });
    if (!r.ok) { router.refresh(); return setError(r.error); }
    toast.success(plan?.active ? "Plan saved" : "Repeat plan started");
    onOpenChange(false);
    router.refresh();
  });

  return (
    <Form {...form}>
      <FormDialog open={open} onOpenChange={onOpenChange} size="sm" onSubmit={submit} title={title}
        description={`The next ${SERVICE} falls due one interval after the last one.`}
        footer={<>
          <Button type="button" variant="outline" className="bg-card" disabled={busy} onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save plan"}</Button>
        </>}>
        <SelectField control={form.control} name="kind" label="Plan type">
          <SelectItem value="fixed">Fixed plan</SelectItem>
          <SelectItem value="flexible">Decides each time</SelectItem>
        </SelectField>
        <div className="grid grid-cols-2 gap-3">
          <FieldRow control={form.control} name="intervalDays" label="Every (days)">
            {(f) => <Input {...f} inputMode="numeric" autoComplete="off" onChange={(e) => f.onChange(e.target.value.replace(/\D/g, "").slice(0, 3))} />}
          </FieldRow>
          <FieldRow control={form.control} name="price" label="Price (optional)">
            {(f) => <MoneyInput {...f} onChange={f.onChange} max={10_000_000} />}
          </FieldRow>
        </div>
        <FieldRow control={form.control} name="lastServiceDate" label={`Last ${SERVICE}`}>
          {(f) => <DatePicker {...f} max={today} />}
        </FieldRow>
        <FormError message={error} />
      </FormDialog>
    </Form>
  );
}
