"use client";
import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import type { Slot } from "@/features/settings/queries";
import type { ScheduleWorker } from "@/features/workers/schedule-worker";
import { unassign } from "../actions";
import type { Occupation } from "../occupations";
import type { ScheduleTimes } from "../schedule-times";
import type { Job } from "../types";
import { BacklogList, NeedsConfirming } from "./backlog-list";
import { DateStepper } from "./date-stepper";
import type { OnAction } from "./job-actions";
import { JobDialogs, type OpenDialog } from "./job-dialogs";
import { WorkerDayCard } from "./worker-day-card";

type Props = {
  date: string; today: string; jobs: Job[]; backlog: Job[]; confirming: Job[]; workers: ScheduleWorker[]; allWorkers: ScheduleWorker[];
  slots: Slot[]; occupations: Occupation[]; times: ScheduleTimes; cancelReasons: string[];
};

/** The day's schedule: needs confirming, backlog, then one card per active worker listing their jobs by time. */
export function DayView({ date, today, jobs, backlog, confirming, workers, allWorkers, slots, occupations, times, cancelReasons }: Props) {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const latest = [...confirming, ...backlog, ...jobs];

  const onAction: OnAction = async (action, job) => {
    if (action === "open") {
      const next = new URLSearchParams(params.toString());
      next.set("job", String(job.id));
      return router.push(`${path}?${next}`);
    }
    if (action !== "unassign") return setDialog({ kind: action, jobId: job.id });
    const r = await unassign({ jobId: job.id, version: job.version })
      .catch((): { ok: false; error: string } => ({ ok: false, error: "Something went wrong" }));
    // A conflict means the board is out of date: show the latest so the admin sees why.
    if (!r.ok) { toast.error(r.error); return router.refresh(); }
    toast.success("Job back in the backlog");
    router.refresh();
  };

  const lists = { workers: allWorkers, slots, onAction };
  return (
    <div className="flex flex-col gap-6">
      <DateStepper date={date} today={today} />
      <NeedsConfirming jobs={confirming} {...lists} />
      <BacklogList jobs={backlog} {...lists} />
      <section className="flex flex-col gap-3">
        <h2 className="text-base font-semibold tracking-tight">Workers</h2>
        {workers.length === 0 && <p className="text-muted-foreground">No active workers. Add one on the Workers page.</p>}
        {workers.map((worker) => <WorkerDayCard key={worker.id} worker={worker} date={date} jobs={jobs} {...lists} />)}
      </section>
      <JobDialogs dialog={dialog} latest={latest} onClose={() => setDialog(null)} workers={workers} slots={slots}
        occupations={occupations} times={times} cancelReasons={cancelReasons} today={today} />
    </div>
  );
}
