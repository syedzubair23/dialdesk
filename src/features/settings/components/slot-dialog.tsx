"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Switch } from "@/components/ui/switch";
import { FieldRow } from "@/components/field-row";
import { FormDialog } from "@/components/form-dialog";
import { FormError } from "@/components/form-error";
import { Form, FormControl, FormField, FormItem, FormLabel } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { SelectItem } from "@/components/ui/select";
import { SelectField } from "@/components/select-field";
import { QUARTER_HOURS, clockLabel } from "@/lib/date-labels";
import { upsertSlot } from "../actions";
import { slotFormSchema } from "../form-schemas";
import type { Slot } from "../queries";

type Props = { open: boolean; onOpenChange: (open: boolean) => void; slot: Slot | null };

const times = QUARTER_HOURS.map((t) => <SelectItem key={t} value={t}>{clockLabel(t)}</SelectItem>);

/** Add a time slot, or edit one. Mount it while open so the fields start fresh. */
export function SlotDialog({ open, onOpenChange, slot }: Props) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const form = useForm({ resolver: zodResolver(slotFormSchema), mode: "onTouched", defaultValues: {
    label: slot?.label ?? "", start_time: slot?.start_time ?? "09:00", end_time: slot?.end_time ?? "11:00", active: slot?.active ?? true } });
  const busy = form.formState.isSubmitting;
  const [asking, setAsking] = useState(false);

  const save = async (v: { label: string; start_time: string; end_time: string; active: boolean }) => {
    setError(null);
    const r = await upsertSlot({ ...v, id: slot?.id });
    if (!r.ok) return setError(r.error);
    toast.success(r.returnedJobs ? `Slot saved. ${r.returnedJobs} job${r.returnedJobs === 1 ? "" : "s"} went back to the backlog` : "Slot saved");
    onOpenChange(false);
    router.refresh();
  };
  // Switching an "on" slot off sends its coming jobs back to the backlog, so ask first.
  const submit = form.handleSubmit(async (v) => {
    if (slot?.active && !v.active) return setAsking(true);
    await save(v);
  });

  return (
    <Form {...form}>
      <FormDialog open={open} onOpenChange={onOpenChange} size="sm" onSubmit={submit} title={slot ? "Edit slot" : "Add slot"}
        description="Jobs are booked into a time slot. Times go in 15-minute steps."
        footer={<>
          <Button type="button" variant="outline" className="bg-card" disabled={busy} onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save slot"}</Button>
        </>}>
        <FieldRow control={form.control} name="label" label="Name">{(f) => <Input {...f} maxLength={30} autoComplete="off" />}</FieldRow>
        <div className="grid grid-cols-2 gap-3">
          <SelectField control={form.control} name="start_time" label="Starts">{times}</SelectField>
          <SelectField control={form.control} name="end_time" label="Ends">{times}</SelectField>
        </div>
        <FormField control={form.control} name="active" render={({ field }) => (
          <FormItem className="flex flex-row items-center gap-2">
            <FormControl><Switch checked={field.value} onCheckedChange={field.onChange} /></FormControl>
            <FormLabel>On</FormLabel>
          </FormItem>
        )} />
        <FormError message={error} />
      </FormDialog>
      <ConfirmDialog open={asking} danger title={`Switch off ${slot?.label ?? "this slot"}?`} confirm="Switch off" pending={busy}
        body="Its upcoming jobs go back to the backlog for re-assigning."
        onOpenChange={setAsking} onConfirm={async () => { setAsking(false); await save(form.getValues()); }} />
    </Form>
  );
}
