"use client";
import { SERVICE } from "@/lib/labels";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/date-picker";
import { FieldRow } from "@/components/field-row";
import { FormDialog } from "@/components/form-dialog";
import { Form, FormControl, FormField, FormItem, FormLabel } from "@/components/ui/form";
import { Switch } from "@/components/ui/switch";
import { FormError } from "@/components/form-error";
import { recordPaymentAction } from "@/features/money/actions";
import { collectorsFor, defaultCollector } from "@/features/money/collectors";
import { donePaymentFormSchema, paymentInput } from "@/features/money/form-schemas";
import { PaymentDialog, type PaymentDefaults } from "@/features/money/components/payment-dialog";
import { PaymentFields } from "@/features/money/components/payment-fields";
import { UPLOAD_FAILED } from "@/features/money/receipts/upload";
import { useReceiptUpload } from "@/features/money/receipts/use-receipt-upload";
import { markDone } from "../actions";
import type { Job } from "../types";

type Props = {
  job: Pick<Job, "id" | "version" | "lead_id" | "lead_name" | "scheduled_date" | "price" | "lead_worker_id" | "helper_ids">;
  workers: { id: number; name: string }[]; today: string; open: boolean; onOpenChange: (open: boolean) => void;
  /** Called when the payment failed after the job was marked done, so the host keeps this dialog mounted. */
  onRetry?: () => void;
};

/** Record the day the job happened and, if the customer paid on the spot, the payment. Never later than today. */
export function DoneDialog({ job, workers, today, open, onOpenChange, onRetry }: Props) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [marked, setMarked] = useState(false); // once the job is done it is never sent again, whatever happens to the payment
  const [retry, setRetry] = useState<{ defaults: PaymentDefaults; uploaded?: { file: File; path: string } } | null>(null);
  const schema = useMemo(() => donePaymentFormSchema(today, job.scheduled_date), [today, job.scheduled_date]);
  const collectors = useMemo(() => collectorsFor(job, workers), [job, workers]);
  const form = useForm({
    resolver: zodResolver(schema), mode: "onTouched",
    defaultValues: { doneDate: job.scheduled_date > today ? today : job.scheduled_date, receive: false,
      amount: job.price == null ? "" : String(job.price), method: "", collectedBy: defaultCollector(collectors), receipt: null },
  });
  const receive = useWatch({ control: form.control, name: "receive" });
  const receiptPath = useReceiptUpload();

  const submit = form.handleSubmit(async (v) => {
    // The photo goes up first, so a failed upload leaves the job and the payment untouched.
    const path = v.receive ? await receiptPath(v.receipt).catch(() => null) : undefined;
    if (path === null) return form.setError("receipt", { message: UPLOAD_FAILED });
    if (!marked) {
      const r = await markDone({ jobId: job.id, version: job.version, doneDate: v.doneDate })
        .catch((): { ok: false; error: string } => ({ ok: false, error: "Something went wrong" }));
      if (!r.ok) { router.refresh(); return setError(r.error); }
      setMarked(true);
    }
    if (!v.receive) { toast.success("Job marked done"); onOpenChange(false); return router.refresh(); }
    const paid = await recordPaymentAction({ ...paymentInput({ ...v, receivedDate: v.doneDate }, job.lead_id, job.id), receiptPath: path })
      .catch((): { ok: false; error: string } => ({ ok: false, error: "Something went wrong" }));
    router.refresh();
    if (paid.ok) { toast.success("Marked done and payment recorded"); return onOpenChange(false); }
    toast.error(`Marked done. Payment wasn't saved: ${paid.error}`);
    onRetry?.();
    setRetry({ defaults: { amount: v.amount, method: v.method, collectedBy: v.collectedBy, receivedDate: v.doneDate, receipt: v.receipt },
      uploaded: v.receipt && path ? { file: v.receipt, path } : undefined });
  });

  if (retry) {
    return <PaymentDialog leadId={job.lead_id} jobId={job.id} collectors={collectors} defaults={retry.defaults} uploaded={retry.uploaded} today={today}
      open={open} onOpenChange={onOpenChange} />;
  }
  return (
    <Form {...form}>
      <FormDialog open={open} onOpenChange={onOpenChange} size="sm" onSubmit={submit}
        title={`Mark ${job.lead_name ?? "job"} done`} description={`Which day was the ${SERVICE} done?`}
        footer={<>
          <Button type="button" variant="outline" className="bg-card" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="submit" disabled={form.formState.isSubmitting}>{form.formState.isSubmitting ? "Saving…" : "Mark done"}</Button>
        </>}>
        <FieldRow control={form.control} name="doneDate" label="Done on">{(f) => <DatePicker {...f} max={today} className="w-44" />}</FieldRow>
        <FormField control={form.control} name="receive" render={({ field }) => (
          <FormItem className="flex items-center gap-2">
            <FormControl><Switch checked={field.value} onCheckedChange={field.onChange} /></FormControl>
            <FormLabel>Payment received</FormLabel>
          </FormItem>
        )} />
        {receive && <PaymentFields control={form.control} collectors={collectors} />}
        <FormError message={error} />
      </FormDialog>
    </Form>
  );
}
