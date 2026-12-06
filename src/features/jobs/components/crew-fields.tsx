"use client";
import { useMemo } from "react";
import { useWatch, type UseFormReturn } from "react-hook-form";
import { Checkbox } from "@/components/ui/checkbox";
import { FieldRow } from "@/components/field-row";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Slot } from "@/features/settings/queries";
import type { ScheduleWorker } from "@/features/workers/schedule-worker";
import { localNowHHMM } from "@/lib/time";
import type { AssignFormParsed, AssignFormValues } from "../form-schemas";
import { busyWorkerIds, rangeOf, workerState, type Occupation } from "../occupations";
import { checkAssignment } from "../rules";
import type { ScheduleTimes } from "../schedule-times";
import { HelperList, LeadSelect } from "./assign-fields";
import { WhenFields } from "./when-fields";

/** Any form holding the assign fields (the New job form adds a customer and a price). */
type CrewForm = UseFormReturn<AssignFormValues, unknown, AssignFormParsed>;
type Ctx = { workers: ScheduleWorker[]; slots: Slot[]; occupations: Occupation[]; times: ScheduleTimes; today: string; jobId: number };

/** Who is free, busy or off for the picked time, and whether "Assign anyway" is needed. */
export function useCrew(form: CrewForm, { workers, slots, occupations, jobId }: Ctx) {
  const slotTimes = useMemo(() => new Map(slots.map((s) => [s.id, s])), [slots]);
  const [date, startTime, duration, leadId, helperIds, anyway] =
    useWatch({ control: form.control, name: ["date", "startTime", "durationMinutes", "leadWorkerId", "helperIds", "allowOffDay"] });
  const at = startTime && date ? { date, startTime, durationMinutes: Number(duration) } : null;
  const stateOf = (w: ScheduleWorker) => workerState(w, slotTimes, at, occupations, jobId);
  const chosen = [leadId, ...helperIds.map(String)].filter(Boolean).map((id) => workers.find((w) => String(w.id) === id)).filter((w): w is ScheduleWorker => !!w);
  const needsAnyway = chosen.some((w) => stateOf(w) === "off");

  /** The parsed values as the server will get them, or the first rule they break (best effort; the server decides). */
  const check = (v: AssignFormParsed, ctx: Ctx) => {
    const input = { ...v, allowOffDay: needsAnyway && anyway };
    const found = ctx.slots.find((s) => s.id === v.slotId);
    const problem = checkAssignment({ ...input, today: ctx.today, nowHHMM: localNowHHMM(new Date()), dayStart: ctx.times.dayStart, dayEnd: ctx.times.dayEnd,
      window: found ? { start: found.start_time, end: found.end_time, label: found.label } : null,
      workers: new Map(ctx.workers.map((w) => [w.id, { ...w, range: rangeOf(w, slotTimes) }])),
      busy: busyWorkerIds(ctx.occupations, { date: v.date, startTime: v.startTime, durationMinutes: v.durationMinutes }, ctx.jobId) });
    return { input: { ...input, helpersNeeded: Math.max(v.helpersNeeded, v.helperIds.length) }, problem };
  };
  return { stateOf, needsAnyway, anyway, leadId, check };
}

type Props = { form: CrewForm; crew: ReturnType<typeof useCrew>; workers: ScheduleWorker[]; slots: Slot[]; times: ScheduleTimes; today: string; region: string | null };

/** When, lead worker, helpers and the "Assign anyway" tick. */
export function CrewFields({ form, crew, workers, slots, times, today, region }: Props) {
  return (
    <>
      <WhenFields control={form.control} today={today} times={times} slots={slots} />
      <LeadSelect control={form.control} workers={workers} stateOf={crew.stateOf} region={region} />
      <FieldRow control={form.control} name="helpersNeeded" label="Helpers needed">
        {(f) => <Input {...f} type="number" inputMode="numeric" min={0} max={5} className="w-24" />}
      </FieldRow>
      <HelperList control={form.control} workers={workers} stateOf={crew.stateOf} leadId={crew.leadId} region={region} />
      {crew.needsAnyway && (
        <Label className="min-h-10 font-normal md:min-h-8">
          <Checkbox checked={crew.anyway} onCheckedChange={(on) => form.setValue("allowOffDay", on === true)} />Assign anyway
        </Label>
      )}
    </>
  );
}
