import { SERVICE } from "@/lib/labels";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { endOf } from "@/lib/time";
import { shortDate } from "../slip";
import type { ScheduleTimes } from "../schedule-times";
import type { Job } from "../types";
import { AddJobDialog } from "./add-job-dialog";
import { JobStatusPill } from "./job-status-pill";

type Props = {
  leadId: number; jobs: Job[]; times: ScheduleTimes; slots: { id: number; label: string }[]; workers: { id: number; name: string }[];
  isAdmin: boolean; today: string;
  /** The money summary under the jobs (charged, paid, balance). */
  money?: React.ReactNode;
};

/** The lead page's Service card: every service job for the lead. Admins can add a job and open each one on the schedule. */
export function LeadJobs({ leadId, jobs, times, slots, workers, isAdmin, today, money }: Props) {
  if (!isAdmin && jobs.length === 0 && !money) return null;
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>Service</CardTitle>
        {isAdmin && <AddJobDialog leadId={leadId} slots={slots} times={times} today={today} />}
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {jobs.length === 0 ? <p className="text-muted-foreground">{`No ${SERVICE} jobs yet.`}</p> : (
          <ul className="divide-y">
            {jobs.map((j) => {
              const row = (
                <>
                  <span className="w-20 shrink-0 font-medium">{shortDate(j.scheduled_date)}</span>
                  <span className="min-w-0 flex-1 truncate">{j.start_time ? `${j.start_time}–${endOf(j.start_time, j.duration_minutes)}` : (slots.find((s) => s.id === j.slot_id)?.label ?? "Any time")}</span>
                  <JobStatusPill status={j.status} />
                  <span className="w-24 shrink-0 truncate text-right text-muted-foreground">
                    {workers.find((w) => w.id === j.lead_worker_id)?.name ?? "Unassigned"}
                  </span>
                </>
              );
              const style = "flex items-center gap-3 py-2";
              return (
                <li key={j.id}>
                  {isAdmin
                    ? <Link href={`/admin/schedule?date=${j.scheduled_date}&job=${j.id}`} className={`${style} hover:bg-muted/50`}>{row}</Link>
                    : <div className={style}>{row}</div>}
                </li>
              );
            })}
          </ul>
        )}
        {money}
      </CardContent>
    </Card>
  );
}
