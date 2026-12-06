"use client";
import type { FieldPath, FieldValues } from "react-hook-form";
import { DatePicker } from "@/components/date-picker";
import { DurationSelect } from "@/components/duration-select";
import { FieldRow, type AnyControl } from "@/components/field-row";
import { TimeSelect } from "@/components/time-select";
import { fromMinutes, toMinutes } from "@/lib/time";
import type { ScheduleTimes } from "../schedule-times";
import { SlotField } from "./slot-field";

/** What a form holds for "when": all text, as the selects keep it. */
export type WhenValues = { date: string; startTime: string; durationMinutes: string; slotId: string };
type Props<T extends FieldValues> = {
  control: AnyControl<T>; today: string; times: ScheduleTimes; slots: { id: number; label: string }[];
  /** Label of the choice that leaves the job without a start time; leave out when a time is required. */
  noTime?: string;
};

/** Date, start time, duration and optional time window; the start choices stay inside the working day. */
export function WhenFields<T extends FieldValues>({ control, today, times, slots, noTime }: Props<T>) {
  const c = control as unknown as AnyControl<WhenValues>;
  const name = (n: keyof WhenValues) => n as FieldPath<WhenValues>;
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <FieldRow control={c} name={name("date")} label="Date">{(f) => <DatePicker {...f} min={today} />}</FieldRow>
        <TimeSelect control={c} name={name("startTime")} label="Start time" min={times.dayStart} max={fromMinutes(toMinutes(times.dayEnd) - 15)} none={noTime} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <DurationSelect control={c} name={name("durationMinutes")} label="Duration" />
        <SlotField control={c} name={name("slotId")} slots={slots} />
      </div>
    </>
  );
}
