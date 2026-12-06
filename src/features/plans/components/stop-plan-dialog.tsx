"use client";
import { Service } from "@/lib/labels";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FieldRow } from "@/components/field-row";
import { FormDialog } from "@/components/form-dialog";
import { FormError } from "@/components/form-error";
import { Form } from "@/components/ui/form";
import { Textarea } from "@/components/ui/textarea";
import { stopPlanAction } from "../actions";
import { stopFormSchema } from "../form-schemas";

type Props = { open: boolean; onOpenChange: (open: boolean) => void; leadId: number; planVersion: number };

/** "1 planned job is still on the schedule" (stopping a plan never cancels jobs). */
export function openJobsNote(n: number): string {
  return `${n} planned ${n === 1 ? "job is" : "jobs are"} still on the schedule`;
}

/** Stop the repeat service with a required reason. Mount it while open. */
export function StopPlanDialog({ open, onOpenChange, leadId, planVersion }: Props) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const form = useForm({ resolver: zodResolver(stopFormSchema), mode: "onTouched", defaultValues: { reason: "" } });
  const busy = form.formState.isSubmitting;

  const submit = form.handleSubmit(async (v) => {
    setError(null);
    const r = await stopPlanAction({ leadId, planVersion, reason: v.reason });
    if (!r.ok) { router.refresh(); return setError(r.error); }
    toast.success(r.openJobs ? `Service stopped. ${openJobsNote(r.openJobs)}.` : "Service stopped");
    onOpenChange(false);
    router.refresh();
  });

  return (
    <Form {...form}>
      <FormDialog open={open} onOpenChange={onOpenChange} size="sm" onSubmit={submit} title="Stop service?"
        description={`${Service} reminders stop. Jobs already planned stay on the schedule until you cancel them.`}
        footer={<>
          <Button type="button" variant="outline" className="bg-card" disabled={busy} onClick={() => onOpenChange(false)}>Keep service</Button>
          <Button type="submit" variant="destructive" disabled={busy}>{busy ? "Stopping…" : "Stop service"}</Button>
        </>}>
        <FieldRow control={form.control} name="reason" label="Reason">{(f) => <Textarea {...f} maxLength={120} />}</FieldRow>
        <FormError message={error} />
      </FormDialog>
    </Form>
  );
}
