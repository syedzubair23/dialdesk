"use client";
import { formatSize } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { TruncatedText } from "@/components/truncated-text";
import { endOf } from "@/lib/time";
import { dayDate, jobSlipHref } from "../slip";
import { canTransition } from "../rules";
import type { Job } from "../types";
import type { Slot } from "@/features/settings/queries";
import type { ScheduleWorker } from "@/features/workers/schedule-worker";
import type { OnAction } from "./job-actions";
import { HelperBadge, JobStatusPill } from "./job-status-pill";
import { JobMenu } from "./job-menu";
import { PaymentStatePill } from "@/features/money/components/payment-state-pill";
import { paymentState } from "@/features/money/rules";

type Props = { job: Job; workers: ScheduleWorker[]; slots: Slot[]; onAction: OnAction; confirming?: boolean };

/** One job: who and where, then its buttons. Done is the primary button only in "Needs confirming". */
export function JobCard({ job, workers, slots, onAction, confirming }: Props) {
  const lead = workers.find((w) => w.id === job.lead_worker_id);
  const slot = slots.find((s) => s.id === job.slot_id) ?? null;
  const slip = lead ? jobSlipHref(job, lead, slot) : null;
  const outline = "bg-card";
  return (
    <div className="flex flex-col gap-2 rounded-xl border bg-card p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate font-medium">{job.start_time && `${job.start_time}–${endOf(job.start_time, job.duration_minutes)} · `}{job.lead_name ?? `Lead ${job.lead_id}`}</p>
          {job.lead_address && <TruncatedText text={job.lead_address} className="text-muted-foreground" />}
        </div>
        <span className="flex shrink-0 items-center gap-1">
          <JobStatusPill status={job.status} />
          {job.status === "done" && <PaymentStatePill state={paymentState(job.price, job.paid ?? 0)} />}
        </span>
      </div>
      <p className="flex flex-wrap items-center gap-2 text-muted-foreground">
        {job.lead_size != null && <span>{formatSize(job.lead_size)}</span>}
        {(confirming || job.status === "backlog") && <span>{dayDate(job.scheduled_date)}</span>}
        {job.helper_ids.length > 0 && <span>+{job.helper_ids.length} helper{job.helper_ids.length === 1 ? "" : "s"}</span>}
        <HelperBadge job={job} />
      </p>
      <div className="flex flex-wrap gap-2">
        {canTransition(job.status, "done") && (
          <Button variant="outline" className={outline} onClick={() => onAction("done", job)}>Done</Button>)}
        {job.status === "backlog" && <Button variant="outline" className={outline} onClick={() => onAction("assign", job)}>Assign</Button>}
        {canTransition(job.status, "cancel") && <Button variant="outline" className={outline} onClick={() => onAction("cancel", job)}>Cancel</Button>}
        <JobMenu job={job} slipHref={slip} onAction={onAction} />
      </div>
    </div>
  );
}
