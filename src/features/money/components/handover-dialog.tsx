"use client";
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
import { MoneyInput } from "@/components/masked-inputs";
import { Form } from "@/components/ui/form";
import { Textarea } from "@/components/ui/textarea";
import { recordHandoverAction } from "../actions";
import { handoverFormSchema } from "../handover-form";

type Props = { workerId: number; workerName: string; today: string; open: boolean; onOpenChange: (open: boolean) => void };

/** Cash a worker gave the office. Handing over more than they hold needs a note; the server says so. */
export function HandoverDialog({ workerId, workerName, today, open, onOpenChange }: Props) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const schema = useMemo(() => handoverFormSchema(today), [today]);
  const form = useForm({ resolver: zodResolver(schema), mode: "onTouched", defaultValues: { amount: "", receivedDate: today, note: "" } });

  const submit = form.handleSubmit(async (v) => {
    setError(null);
    const r = await recordHandoverAction({ workerId, amount: Number(v.amount), receivedDate: v.receivedDate, note: v.note || undefined });
    if (!r.ok) return setError(r.error);
    toast.success("Hand-over recorded");
    onOpenChange(false);
    router.refresh();
  });

  return (
    <Form {...form}>
      <FormDialog open={open} onOpenChange={onOpenChange} size="sm" onSubmit={submit}
        title="Record hand-over" description={`Cash ${workerName} gave the office. It can't be edited later.`}
        footer={<>
          <Button type="button" variant="outline" className="bg-card" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="submit" disabled={form.formState.isSubmitting}>{form.formState.isSubmitting ? "Saving…" : "Save hand-over"}</Button>
        </>}>
        <FieldRow control={form.control} name="amount" label="Amount" className="w-44">
          {(f) => <MoneyInput {...f} onChange={f.onChange} max={10_000_000} />}
        </FieldRow>
        <FieldRow control={form.control} name="receivedDate" label="Received on">{(f) => <DatePicker {...f} max={today} className="w-44" />}</FieldRow>
        <FieldRow control={form.control} name="note" label="Note">{(f) => <Textarea {...f} maxLength={500} />}</FieldRow>
        <FormError message={error} />
      </FormDialog>
    </Form>
  );
}
