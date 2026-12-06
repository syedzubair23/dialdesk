"use client";
import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { Slot } from "@/features/settings/queries";
import type { ScheduleWorker } from "@/features/workers/schedule-worker";
import { addDays } from "@/lib/dates";
import { BacklogPanel } from "../calendar/backlog-panel";
import { CalendarToolbar } from "../calendar/calendar-toolbar";
import type { Placement } from "../calendar/drop-plan";
import { dayHeaderCounts, jobEvents, offBackground, soloWorker, visibleHours } from "../calendar/events";
import { weekFilters } from "../calendar/filters";
import { NewJobDialog } from "../calendar/new-job-dialog";
import { localNowIso } from "../calendar/options";
import { useCalendarActions } from "../calendar/use-calendar-actions";
import type { Occupation } from "../occupations";
import { workingRange } from "../rules";
import type { ScheduleTimes } from "../schedule-times";
import type { Job } from "../types";
import type { AssignPrefill } from "./assign-dialog";
import { JobDialogs, type OpenDialog } from "./job-dialogs";

/**
 * Browser only: FullCalendar formats dates with Intl, whose spacing differs between Node and browsers, so a server render
 * never hydrates cleanly. The placeholder keeps the layout while it loads.
 */
const WeekCalendar = dynamic(() => import("../calendar/week-calendar").then((m) => m.WeekCalendar), {
  ssr: false, loading: () => <div aria-busy="true" aria-label="Loading the week" className="min-h-[32rem] min-w-0 flex-1 rounded-lg border bg-card" />,
});

type Props = {
  start: string; today: string; nowIso: string; jobs: Job[]; backlog: Job[]; workers: ScheduleWorker[]; allWorkers: ScheduleWorker[];
  slots: Slot[]; occupations: Occupation[]; times: ScheduleTimes; cancelReasons: string[];
};

/** Team-time-zone "now", ticking each minute so the now line and past shading keep up without a reload. */
function useLocalNow(initial: string) {
  const [now, setNow] = useState(initial);
  useEffect(() => {
    const t = setInterval(() => setNow(localNowIso(new Date())), 60_000);
    return () => clearInterval(t);
  }, []);
  return now;
}

/**
 * The admin week: toolbar, the backlog panel and the time grid filtered by worker and region.
 * Click or drag empty time for a new job, drag a backlog card in to assign it, drag or resize a job to move it, click one to open it.
 */
export function WeekBoard({ start, today, nowIso, jobs, backlog, workers, allWorkers, slots, occupations, times, cancelReasons }: Props) {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const now = useLocalNow(nowIso);
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const [prefill, setPrefill] = useState<AssignPrefill | undefined>();
  /** The New job dialog, with where it was opened from (null: the toolbar button, no time yet). */
  const [newJob, setNewJob] = useState<{ at: Placement | null; key: number } | null>(null);
  const { workers: filter, region } = weekFilters(params);
  const all = useMemo(() => [...backlog, ...jobs.filter((j) => !backlog.some((b) => b.id === j.id))], [backlog, jobs]);
  const end = addDays(start, 6);
  const week = all.filter((j) => j.scheduled_date >= start && j.scheduled_date <= end && (!region || j.lead_region === region));
  const rangeFor = useMemo(() => {
    const times = new Map(slots.filter((s) => s.active).map((s) => [s.id, s]));
    return (w: ScheduleWorker, weekday: number) => workingRange(w.slots, times, weekday);
  }, [slots]);
  const hours = visibleHours(week, times.dayStart, times.dayEnd);
  const solo = soloWorker(filter, workers);
  const events = [...jobEvents(week, allWorkers, filter), ...(solo ? offBackground(solo, start, rangeFor, times.dayStart, times.dayEnd) : [])];
  const counts = solo ? null : dayHeaderCounts(filter ? workers.filter((w) => filter.has(w.id)) : workers, start, rangeFor);
  const hrefOf = (jobId: number) => { const q = new URLSearchParams(params.toString()); q.set("job", String(jobId)); return `${path}?${q}`; };
  const openNew = (at: Placement | null) => setNewJob({ at, key: Date.now() });
  const openAssign = (jobId: number, p?: AssignPrefill) => { setPrefill(p); setDialog({ kind: "assign", jobId }); };
  const actions = useCalendarActions({ jobs: all, slots, times, onNewJob: openNew, onAssign: openAssign });

  return (
    <div className="flex flex-col gap-4">
      <CalendarToolbar start={start} today={today} workers={workers} onNewJob={() => openNew(null)} />
      <div className="flex items-start gap-4">
        <BacklogPanel jobs={backlog} today={today} hrefOf={hrefOf} onAssign={(jobId) => openAssign(jobId)} />
        <WeekCalendar start={start} dayStart={hours.start} dayEnd={hours.end} nowIso={now} events={events} counts={counts}
          onOpen={(id) => router.push(hrefOf(id))} onSelect={actions.select} onEventChange={actions.change} onDrop={actions.drop} />
      </div>
      <JobDialogs dialog={dialog} latest={all} onClose={() => { setDialog(null); setPrefill(undefined); }} workers={workers} slots={slots}
        occupations={occupations} times={times} cancelReasons={cancelReasons} today={today} prefill={prefill} />
      {newJob && (
        <NewJobDialog key={newJob.key} at={newJob.at} workers={workers} slots={slots} occupations={occupations} times={times} today={today}
          open onOpenChange={(open) => { if (!open) setNewJob(null); }} />
      )}
    </div>
  );
}
