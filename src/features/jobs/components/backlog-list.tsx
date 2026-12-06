import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import type { Slot } from "@/features/settings/queries";
import type { ScheduleWorker } from "@/features/workers/schedule-worker";
import type { Job } from "../types";
import type { OnAction } from "./job-actions";
import { JobCard } from "./job-card";

type Props = { jobs: Job[]; workers: ScheduleWorker[]; slots: Slot[]; onAction: OnAction };

/** Jobs waiting for a worker. */
export function BacklogList({ jobs, workers, slots, onAction }: Props) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-base font-semibold tracking-tight">Backlog</h2>
      {jobs.length === 0 ? <p className="text-muted-foreground">Nothing waiting for a worker.</p>
        : jobs.map((job) => <JobCard key={job.id} job={job} workers={workers} slots={slots} onAction={onAction} />)}
    </section>
  );
}

/** Assigned jobs whose day has passed: confirm them done or move them. Hidden when there are none. */
export function NeedsConfirming({ jobs, workers, slots, onAction }: Props) {
  if (jobs.length === 0) return null;
  return (
    <Alert className="flex flex-col gap-2">
      <AlertTitle>Needs confirming</AlertTitle>
      <AlertDescription className="flex flex-col gap-2">
        <span>These jobs are past their date. Mark them done, reschedule or cancel.</span>
        {jobs.map((job) => <JobCard key={job.id} job={job} workers={workers} slots={slots} onAction={onAction} confirming />)}
      </AlertDescription>
    </Alert>
  );
}
