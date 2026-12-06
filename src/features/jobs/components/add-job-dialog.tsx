"use client";
import { SERVICE } from "@/lib/labels";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FieldRow } from "@/components/field-row";
import { FormDialog } from "@/components/form-dialog";
import { Form } from "@/components/ui/form";
import { MoneyInput } from "@/components/masked-inputs";
import { FormError } from "@/components/form-error";
import { addJob } from "../actions";
import { NO_WINDOW, addJobFormSchema } from "../form-schemas";
import type { ScheduleTimes } from "../schedule-times";
import { WhenFields } from "./when-fields";

type Props = { leadId: number; slots: { id: number; label: string }[]; times: ScheduleTimes; today: string };

/** Admin: book a service job for this lead by hand (date, optional time, duration, window and price). */
export function AddJobDialog({ leadId, slots, times, today }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const schema = useMemo(() => addJobFormSchema(today), [today]);
  const form = useForm({ resolver: zodResolver(schema), mode: "onTouched", defaultValues: {
    date: today, startTime: "", durationMinutes: String(times.defaultDurationMinutes), slotId: NO_WINDOW, price: "" } });

  const submit = form.handleSubmit(async ({ slotId, startTime, ...rest }) => {
    const r = await addJob({ leadId, ...rest, slotId: slotId ?? undefined, startTime: startTime || undefined });
    if (!r.ok) return setError(r.error);
    toast.success("Job added");
    setOpen(false);
    router.refresh();
  });

  return (
    <>
      <Button variant="outline" className="bg-card" onClick={() => setOpen(true)}>Add job</Button>
      <Form {...form}>
        <FormDialog open={open} onOpenChange={setOpen} size="sm" onSubmit={submit}
          title={`Add ${SERVICE} job`} description="It goes to the backlog until you assign workers."
          footer={<>
            <Button type="button" variant="outline" className="bg-card" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={form.formState.isSubmitting}>{form.formState.isSubmitting ? "Saving…" : "Add job"}</Button>
          </>}>
          <WhenFields control={form.control} today={today} times={times} slots={slots} noTime="No time yet" />
          <FieldRow control={form.control} name="price" label="Price (optional)" className="w-44">
            {(f) => <MoneyInput {...f} onChange={f.onChange} max={10_000_000} />}
          </FieldRow>
          <FormError message={error} />
        </FormDialog>
      </Form>
    </>
  );
}
