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
import type { Slot } from "@/features/settings/queries";
import type { ScheduleWorker } from "@/features/workers/schedule-worker";
import { assign } from "../actions";
import { NO_WINDOW, assignFormSchema, type AssignFormParsed, type AssignFormValues } from "../form-schemas";
import type { Occupation } from "../occupations";
import type { ScheduleTimes } from "../schedule-times";
import type { Job } from "../types";
import { CrewFields, useCrew } from "./crew-fields";

/**
 * Where the calendar put the job: a backlog card dropped on a time (no window), or a moved job whose worker is off then
 * (crew and window kept, so only "Assign anyway" is left to tick).
 */
export type AssignPrefill = { date: string; startTime: string; durationMinutes: number; slotId?: number | null; leadId?: number; helperIds?: number[] };
type Props = { job: Job; workers: ScheduleWorker[]; slots: Slot[]; occupations: Occupation[]; times: ScheduleTimes; today: string; prefill?: AssignPrefill;
  open: boolean; onOpenChange: (open: boolean) => void };

/** Pick date, start time, duration, lead and helpers. Workers busy then are disabled; off-hours ones need "Assign anyway". */
export function AssignDialog({ job, workers, slots, occupations, times, today, prefill, open, onOpenChange }: Props) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const schema = useMemo(() => assignFormSchema(today), [today]);
  const windowId = prefill ? (prefill.slotId ?? null) : job.slot_id;
  const windowStart = windowId != null ? slots.find((s) => s.id === windowId)?.start_time : undefined;
  const leadId = prefill?.leadId ?? job.lead_worker_id;
  const form = useForm<AssignFormValues, unknown, AssignFormParsed>({
    resolver: zodResolver(schema), mode: "onTouched",
    defaultValues: {
      date: prefill?.date ?? (job.scheduled_date < today ? today : job.scheduled_date),
      startTime: prefill?.startTime ?? job.start_time ?? windowStart ?? "",
      durationMinutes: String(prefill?.durationMinutes ?? (job.duration_minutes || times.defaultDurationMinutes)),
      slotId: windowId == null ? NO_WINDOW : String(windowId),
      leadWorkerId: leadId != null ? String(leadId) : "",
      helperIds: prefill?.helperIds ?? job.helper_ids, helpersNeeded: String(job.helpers_needed), allowOffDay: false,
    },
  });
  const ctx = { workers, slots, occupations, times, today, jobId: job.id };
  const crew = useCrew(form, ctx);

  const submit = form.handleSubmit(async (v) => {
    const { input, problem } = crew.check(v, ctx);
    if (problem) return setError(problem);
    const r = await assign({ jobId: job.id, version: job.version, ...input });
    if (!r.ok) { router.refresh(); return setError(r.error); }
    toast.success("Job assigned");
    onOpenChange(false);
    router.refresh();
  });

  return (
    <Form {...form}>
      <FormDialog open={open} onOpenChange={onOpenChange} size="md" onSubmit={submit}
        title={`Assign ${job.lead_name ?? "job"}`}
        description="Workers on another job then can't be picked. Workers off then need a tick."
        footer={<>
          <Button type="button" variant="outline" className="bg-card" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="submit" disabled={form.formState.isSubmitting}>{form.formState.isSubmitting ? "Assigning…" : "Assign"}</Button>
        </>}>
        <CrewFields form={form} crew={crew} workers={workers} slots={slots} times={times} today={today} region={job.lead_region} />
        <FormError message={error} />
      </FormDialog>
    </Form>
  );
}
