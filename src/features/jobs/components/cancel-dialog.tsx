"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { AlertDialog, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/date-picker";
import { FieldRow } from "@/components/field-row";
import { Form } from "@/components/ui/form";
import { SelectItem } from "@/components/ui/select";
import { SelectField } from "@/components/select-field";
import { Textarea } from "@/components/ui/textarea";
import { FormError } from "@/components/form-error";
import { cancel } from "../actions";
import { cancelFormSchema } from "../form-schemas";
import type { Job } from "../types";

const DNC_REASON = "Customer cancelled";

type Props = {
  job: Pick<Job, "id" | "version" | "lead_name" | "scheduled_date">; reasons: string[]; today: string;
  open: boolean; onOpenChange: (open: boolean) => void;
  /** A do-not-call customer: the reason starts as "Customer cancelled" and a rebook is not offered (it would be refused). */
  dnc?: boolean;
};

/** Cancel with a reason (a note is required for "Other") and an optional rebook date. */
export function CancelDialog({ job, reasons, today, open, onOpenChange, dnc }: Props) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const schema = useMemo(() => cancelFormSchema(today), [today]);
  const form = useForm({ resolver: zodResolver(schema), mode: "onTouched", defaultValues: { reason: dnc && reasons.includes(DNC_REASON) ? DNC_REASON : "", note: "", rebookDate: "" } });
  const reason = useWatch({ control: form.control, name: "reason" });
  const busy = form.formState.isSubmitting;

  const submit = form.handleSubmit(async (v) => {
    const r = await cancel({ jobId: job.id, version: job.version, reason: v.reason, note: v.note.trim() || undefined, rebookDate: v.rebookDate || undefined });
    if (!r.ok) { router.refresh(); return setError(r.error); }
    toast.success(v.rebookDate ? "Job cancelled and rebooked" : "Job cancelled");
    onOpenChange(false);
    router.refresh();
  });

  return (
    <Form {...form}>
      <AlertDialog open={open} onOpenChange={onOpenChange}>
        <AlertDialogContent className="max-h-[90dvh] overflow-y-auto">
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel {job.lead_name ?? "this job"}?</AlertDialogTitle>
            <AlertDialogDescription>{dnc ? "The job leaves the schedule. This customer is do-not-call, so it can't be rebooked." : "The job leaves the schedule. Add a rebook date to get a new job."}</AlertDialogDescription>
          </AlertDialogHeader>
          <div className="flex flex-col gap-3">
            <SelectField control={form.control} name="reason" label="Reason" placeholder="Pick a reason">
              {reasons.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}
            </SelectField>
            <FieldRow control={form.control} name="note" label={reason === "Other" ? "Note" : "Note (optional)"}>
              {(f) => <Textarea {...f} maxLength={500} />}
            </FieldRow>
            {!dnc && <FieldRow control={form.control} name="rebookDate" label="Rebook on (optional)">
              {(f) => <DatePicker {...f} min={today} className="w-44" />}
            </FieldRow>}
            <FormError message={error} />
          </div>
          <AlertDialogFooter>
            <Button variant="outline" className="bg-card" disabled={busy} onClick={() => onOpenChange(false)}>Keep job</Button>
            <Button variant="destructive" disabled={busy} onClick={submit}>{busy ? "Cancelling…" : "Cancel job"}</Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Form>
  );
}
