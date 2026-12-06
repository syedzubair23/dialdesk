"use client";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { addDays } from "@/lib/dates";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/date-picker";
import { FieldRow } from "@/components/field-row";
import { FormDialog } from "@/components/form-dialog";
import { FormError } from "@/components/form-error";
import { Form } from "@/components/ui/form";
import { snoozeFormSchema } from "../form-schemas";

type Props = { open: boolean; onOpenChange: (open: boolean) => void; today: string; onPick: (until: string) => Promise<string | null> };

/** Pick the day reminders come back. `onPick` returns a server error to show, or null when it worked. */
export function SnoozeDateDialog({ open, onOpenChange, today, onPick }: Props) {
  const [error, setError] = useState<string | null>(null);
  const schema = useMemo(() => snoozeFormSchema(today), [today]);
  const form = useForm({ resolver: zodResolver(schema), mode: "onTouched", defaultValues: { until: "" } });
  const busy = form.formState.isSubmitting;
  const submit = form.handleSubmit(async (v) => {
    setError(null);
    const message = await onPick(v.until);
    if (message) return setError(message);
    onOpenChange(false);
  });
  return (
    <Form {...form}>
      <FormDialog open={open} onOpenChange={onOpenChange} size="sm" onSubmit={submit} title="Snooze until"
        description="Reminders for this customer come back on the day you pick."
        footer={<>
          <Button type="button" variant="outline" className="bg-card" disabled={busy} onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Snooze"}</Button>
        </>}>
        <FieldRow control={form.control} name="until" label="Remind me on">
          {(f) => <DatePicker {...f} min={addDays(today, 1)} max={addDays(today, 180)} />}
        </FieldRow>
        <FormError message={error} />
      </FormDialog>
    </Form>
  );
}
