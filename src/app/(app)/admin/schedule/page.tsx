import { requireAdminPage } from "@/lib/guard";
import { localDate, weekStart } from "@/lib/dates";
import { listSlots, getSettings } from "@/features/settings/queries";
import { listWorkers } from "@/features/workers/queries";
import { toScheduleWorker } from "@/features/workers/schedule-worker";
import { backlog, dncWithOpenJobs, getJob, jobsForDay, jobsForWeek, needsConfirming } from "@/features/jobs/reads";
import { jobEvents } from "@/features/jobs/events";
import { occupationsOf } from "@/features/jobs/occupations";
import { parseScheduleParams } from "@/features/jobs/schedule-params";
import { DncJobsAlert } from "@/features/jobs/components/dnc-jobs-alert";
import { DayView } from "@/features/jobs/components/day-view";
import { paymentsFor } from "@/features/money/queries";
import { JobSheet } from "@/features/jobs/components/job-sheet";
import { ScheduleTabs } from "@/features/jobs/components/schedule-tabs";
import { ScheduleViews } from "@/features/jobs/components/schedule-views";
import { WeekBoard } from "@/features/jobs/components/week-board";
import { localNowIso } from "@/features/jobs/calendar/options";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function SchedulePage({ searchParams }: Props) {
  await requireAdminPage();
  const today = localDate(new Date());
  const { date, view, jobId } = parseScheduleParams(await searchParams, today);
  const start = weekStart(date);
  const [jobs, week, waiting, confirming, dnc, allWorkers, slots, settings, open] = await Promise.all([
    jobsForDay(date), view === "week" ? jobsForWeek(start) : Promise.resolve([]), backlog(), needsConfirming(today), dncWithOpenJobs(),
    listWorkers().then((list) => list.map(toScheduleWorker)), listSlots(), getSettings(), jobId ? getJob(jobId) : Promise.resolve(null),
  ]);
  const [events, payments] = open ? await Promise.all([jobEvents(open.id), paymentsFor({ jobId: open.id })]) : [[], []];
  const workers = allWorkers.filter((w) => w.active);
  const times = { dayStart: settings.dayStart, dayEnd: settings.dayEnd, defaultDurationMinutes: settings.defaultDurationMinutes };
  return (
    <div className={view === "week" ? "mx-auto flex flex-col gap-4" : "mx-auto flex max-w-4xl flex-col gap-4"}>
      <h1 className="text-xl font-semibold tracking-tight">Schedule</h1>
      {/* The week calendar's toolbar has its own Day/Week tabs; below md the week shows the day view, which needs these. */}
      <div className={view === "week" ? "md:hidden" : undefined}><ScheduleTabs view={view} date={view === "week" ? start : date} /></div>
      <DncJobsAlert jobs={dnc} cancelReasons={settings.cancelReasons} today={today} />
      <ScheduleViews view={view}
        day={<DayView date={date} today={today} jobs={jobs} backlog={waiting} confirming={confirming} workers={workers}
          allWorkers={allWorkers} slots={slots} occupations={occupationsOf(jobs)} times={times} cancelReasons={settings.cancelReasons} />}
        week={<WeekBoard start={start} today={today} nowIso={localNowIso(new Date())} jobs={week} backlog={waiting} workers={workers} allWorkers={allWorkers} slots={slots}
          occupations={occupationsOf(week)} times={times} cancelReasons={settings.cancelReasons} />} />
      {open && <JobSheet key={open.id} job={open} events={events} workers={allWorkers} slots={slots} payments={payments} today={today} />}
    </div>
  );
}
