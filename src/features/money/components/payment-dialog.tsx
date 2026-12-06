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
import { Form, FormControl, FormField, FormItem, FormLabel } from "@/components/ui/form";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { recordPaymentAction } from "../actions";
import type { Collector } from "../collectors";
import { paymentFormSchema, paymentInput } from "../form-schemas";
import { UPLOAD_FAILED } from "../receipts/upload";
import { useReceiptUpload, type UploadedReceipt } from "../receipts/use-receipt-upload";
import { PaymentFields } from "./payment-fields";

export type PaymentDefaults = { amount: string; method: string; collectedBy: string; receivedDate: string; receipt?: File | null };
type Props = {
  leadId: number; jobId: number | null; collectors: Collector[]; defaults: PaymentDefaults; today: string;
  cancelled?: boolean; open: boolean; onOpenChange: (open: boolean) => void;
  /** A photo already uploaded for this payment (the done dialog's retry), so it isn't uploaded twice. */
  uploaded?: UploadedReceipt;
};

/** Record money received from a customer, usually against one job. A correction takes money off instead. */
export function PaymentDialog({ leadId, jobId, collectors, defaults, today, cancelled, open, onOpenChange, uploaded }: Props) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const schema = useMemo(() => paymentFormSchema(today), [today]);
  const form = useForm({ resolver: zodResolver(schema), mode: "onTouched", defaultValues: { receipt: null, ...defaults, correction: false, note: "" } });
  const receiptPath = useReceiptUpload(uploaded);

  const submit = form.handleSubmit(async (v) => {
    const path = await receiptPath(v.receipt).catch(() => null);
    if (path === null) return form.setError("receipt", { message: UPLOAD_FAILED });
    const r = await recordPaymentAction({ ...paymentInput(v, leadId, jobId), receiptPath: path });
    if (!r.ok) { router.refresh(); return setError(r.error); }
    toast.success("Payment recorded");
    onOpenChange(false);
    router.refresh();
  });

  return (
    <Form {...form}>
      <FormDialog open={open} onOpenChange={onOpenChange} size="sm" onSubmit={submit}
        title="Record payment" description="Money received from the customer. It can't be edited later, only corrected."
        footer={<>
          <Button type="button" variant="outline" className="bg-card" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="submit" disabled={form.formState.isSubmitting}>{form.formState.isSubmitting ? "Saving…" : "Save payment"}</Button>
        </>}>
        {cancelled && <p className="text-muted-foreground">This job was cancelled — the payment will count as credit.</p>}
        <PaymentFields control={form.control} collectors={collectors} />
        <FieldRow control={form.control} name="receivedDate" label="Received on">{(f) => <DatePicker {...f} max={today} className="w-44" />}</FieldRow>
        <FormField control={form.control} name="correction" render={({ field }) => (
          <FormItem className="flex items-center gap-2">
            <FormControl><Switch checked={field.value} onCheckedChange={field.onChange} /></FormControl>
            <FormLabel>Correction (take money off)</FormLabel>
          </FormItem>
        )} />
        <FieldRow control={form.control} name="note" label="Note (required for a correction)">{(f) => <Textarea {...f} maxLength={500} />}</FieldRow>
        <FormError message={error} />
      </FormDialog>
    </Form>
  );
}
