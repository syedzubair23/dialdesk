"use client";
import { useRouter } from "next/navigation";
import type { DateSelectInfo, DropInfo, EventChangeInfo } from "@fullcalendar/react";
import { toast } from "sonner";
import type { Slot } from "@/features/settings/queries";
import { localDate } from "@/lib/dates";
import { localNowHHMM, toMinutes } from "@/lib/time";
import { reschedule } from "../actions";
import type { AssignPrefill } from "../components/assign-dialog";
import { checkTime } from "../rules";
import type { ScheduleTimes } from "../schedule-times";
import { dayDate } from "../slip";
import type { Job } from "../types";
import { placementOf, planDrop, planSelect, spanText, type Placement } from "./drop-plan";

type Args = {
  jobs: Job[]; slots: Slot[]; times: ScheduleTimes;
  onNewJob: (at: Placement) => void;
  onAssign: (jobId: number, prefill: AssignPrefill) => void;
};

/** The server's words for a worker outside their hours; that drop opens Assign so "Assign anyway" can be ticked. */
const OFF_TIME = "isn't working then";

/** Grid handlers: select → New job, drag/resize → reschedule (reverted with a toast when refused), backlog drop → Assign. */
export function useCalendarActions({ jobs, slots, times, onNewJob, onAssign }: Args) {
  const router = useRouter();
  /** Read at the moment of the action, in the team time zone, so a page left open overnight still refuses the past. */
  const now = () => { const d = new Date(); return { today: localDate(d), nowHHMM: localNowHHMM(d), dayStart: times.dayStart, dayEnd: times.dayEnd }; };
  const jobOf = (id: unknown) => jobs.find((j) => j.id === Number(id));
  const windowOf = (job: Job) => {
    const s = job.slot_id != null ? slots.find((x) => x.id === job.slot_id) : undefined;
    return s ? { start: s.start_time, end: s.end_time, label: s.label } : null;
  };

  const select = (info: DateSelectInfo) => {
    info.view.calendar.unselect();
    const at = planSelect(info.start, info.end, { ...now(), defaultDurationMinutes: times.defaultDurationMinutes });
    if ("error" in at) toast.error(at.error);
    else onNewJob(at);
  };

  const change = async (info: EventChangeInfo) => {
    const job = jobOf(info.event.extendedProps.jobId);
    const { start, end } = info.event;
    if (!job || !start || !end) return info.revert();
    const next = placementOf(start, end);
    const plan = planDrop(job, next, { ...now(), window: windowOf(job) });
    if (plan.kind === "none") return;
    if (plan.kind === "error") { info.revert(); toast.error(plan.message); return; }
    const r = await reschedule(plan.input);
    if (r.ok) {
      toast.success(`${job.lead_name ?? "Job"} is now ${dayDate(next.date)}, ${spanText(next)}`);
    } else {
      info.revert();
      if (r.error.includes(OFF_TIME)) {
        onAssign(job.id, { ...next, slotId: job.slot_id, leadId: job.lead_worker_id ?? undefined, helperIds: job.helper_ids });
      } else {
        toast.error(r.error);
      }
    }
    router.refresh();
  };

  /** A backlog card dropped on a time: the job's own length, shortened to end by dayEnd, then Assign to pick the crew. */
  const drop = (info: DropInfo) => {
    const job = jobOf(info.draggedEl.dataset.jobId);
    if (!job) return;
    const { date, startTime } = placementOf(info.date, info.date);
    const room = toMinutes(times.dayEnd) - toMinutes(startTime);
    const at = { date, startTime, durationMinutes: Math.max(15, Math.min(job.duration_minutes, room)) };
    const problem = checkTime({ ...at, ...now(), window: null });
    if (problem) toast.error(problem);
    else onAssign(job.id, { ...at, slotId: null });
  };

  return { select, change, drop };
}
