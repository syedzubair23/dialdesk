import { Card } from "@/components/ui/card";
import { weekdayOf } from "@/lib/dates";
import type { Slot } from "@/features/settings/queries";
import type { ScheduleWorker } from "@/features/workers/schedule-worker";
import type { Job } from "../types";
import type { OnAction } from "./job-actions";
import { JobCard } from "./job-card";

type Props = { worker: ScheduleWorker; date: string; jobs: Job[]; workers: ScheduleWorker[]; slots: Slot[]; onAction: OnAction };

/** One worker's day: their jobs in time order, or "No jobs" (works that day) / "Off". Gaps between jobs aren't drawn. */
export function WorkerDayCard({ worker, date, jobs, workers, slots, onAction }: Props) {
  const mine = jobs.filter((j) => j.lead_worker_id === worker.id || j.helper_ids.includes(worker.id))
    .sort((a, b) => (a.start_time ?? "99:99").localeCompare(b.start_time ?? "99:99") || a.id - b.id);
  const works = worker.slots.some((s) => s.weekday === weekdayOf(date));
  return (
    <Card className="gap-3 p-4">
      <h3 className="text-base font-semibold tracking-tight">{worker.name}</h3>
      <div className="flex flex-col gap-3">
        {mine.length > 0
          ? mine.map((job) => <JobCard key={job.id} job={job} workers={workers} slots={slots} onAction={onAction} />)
          : <p className={works ? "" : "text-subtle-foreground"}>{works ? "No jobs" : "Off"}</p>}
      </div>
    </Card>
  );
}
