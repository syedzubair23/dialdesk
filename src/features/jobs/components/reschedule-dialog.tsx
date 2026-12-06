"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FormDialog } from "@/components/form-dialog";
import { Form } from "@/components/ui/form";
import { FormError } from "@/components/form-error";
import { reschedule } from "../actions";
import { NO_WINDOW, rescheduleFormSchema } from "../form-schemas";
import type { ScheduleTimes } from "../schedule-times";
import type { Job } from "../types";
import { WhenFields } from "./when-fields";

type Props = {
  job: Pick<Job, "id" | "version" | "lead_name" | "scheduled_date" | "slot_id" | "start_time" | "duration_minutes" | "status">;
  slots: { id: number; label: string }[]; times: ScheduleTimes; today: string; open: boolean; onOpenChange: (open: boolean) => void;
};

/** Move a job to another date, time and window. An assigned job returns to the backlog (the server decides). */
export function RescheduleDialog({ job, slots, times, today, open, onOpenChange }: Props) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const schema = useMemo(() => rescheduleFormSchema(today), [today]);
  const form = useForm({
    resolver: zodResolver(schema), mode: "onTouched",
    defaultValues: {
      date: job.scheduled_date < today ? today : job.scheduled_date, startTime: job.start_time ?? "",
      durationMinutes: String(job.duration_minutes || times.defaultDurationMinutes), slotId: job.slot_id == null ? NO_WINDOW : String(job.slot_id),
    },
  });

  const submit = form.handleSubmit(async ({ startTime, ...rest }) => {
    // No time given keeps the job's own; the server refuses an assigned job that has none.
    const r = await reschedule({ jobId: job.id, version: job.version, ...rest, startTime: startTime || undefined });
    if (!r.ok) { router.refresh(); return setError(r.error); }
    toast.success("Job rescheduled");
    onOpenChange(false);
    router.refresh();
  });

  return (
    <Form {...form}>
      <FormDialog open={open} onOpenChange={onOpenChange} size="sm" onSubmit={submit}
        title={`Reschedule ${job.lead_name ?? "job"}`}
        description={job.status === "assigned" ? "The crew stays if they are free and working then." : "Pick the new date, time and window."}
        footer={<>
          <Button type="button" variant="outline" className="bg-card" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="submit" disabled={form.formState.isSubmitting}>{form.formState.isSubmitting ? "Saving…" : "Reschedule"}</Button>
        </>}>
        <WhenFields control={form.control} today={today} times={times} slots={slots} />
        <FormError message={error} />
      </FormDialog>
    </Form>
  );
}
