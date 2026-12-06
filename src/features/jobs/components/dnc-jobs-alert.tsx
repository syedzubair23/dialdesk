"use client";
import { useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { dayDate } from "../slip";
import type { Job } from "../types";
import { CancelDialog } from "./cancel-dialog";
import { JobStatusPill } from "./job-status-pill";

type Props = { jobs: Job[]; cancelReasons: string[]; today: string };

/** Customers marked do-not-call who still have an open job. The admin cancels each one; nothing is cancelled for them. */
export function DncJobsAlert({ jobs, cancelReasons, today }: Props) {
  const [openId, setOpenId] = useState<number | null>(null);
  if (jobs.length === 0) return null;
  const open = jobs.find((j) => j.id === openId);
  return (
    <Alert variant="destructive">
      <AlertTitle>Do-not-call customers with open jobs ({jobs.length})</AlertTitle>
      <AlertDescription className="flex flex-col gap-2">
        {jobs.map((job) => (
          <div key={job.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card p-2 text-foreground">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <span className="truncate font-medium">{job.lead_name ?? `Lead ${job.lead_id}`}</span>
              <span className="text-muted-foreground">{dayDate(job.scheduled_date)}</span>
              <JobStatusPill status={job.status} />
            </div>
            <Button variant="destructive" onClick={() => setOpenId(job.id)}>Cancel job</Button>
          </div>
        ))}
      </AlertDescription>
      {open && <CancelDialog key={open.id} job={open} reasons={cancelReasons} today={today} dnc open onOpenChange={(o) => !o && setOpenId(null)} />}
    </Alert>
  );
}
