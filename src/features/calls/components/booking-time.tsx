"use client";
import { DurationSelectValue } from "@/components/duration-select";
import { TimeSelectValue } from "@/components/time-select";
import type { ScheduleTimes } from "@/features/jobs/schedule-times";
import { fromMinutes, toMinutes } from "@/lib/time";

type Props = { times: ScheduleTimes; startTime: string; duration: string; disabled: boolean; onStartTime: (v: string) => void; onDuration: (v: string) => void };
const label = "flex flex-col gap-1 text-xs text-subtle-foreground";

/** The time the customer agreed to, if any. The duration only matters once there is a time. */
export function BookingTime({ times, startTime, duration, disabled, onStartTime, onDuration }: Props) {
  return (
    <>
      <label className={label}>
        Start time (optional)
        <TimeSelectValue aria-label="Start time (optional)" className="w-32 bg-card" value={startTime} onChange={onStartTime} disabled={disabled}
          min={times.dayStart} max={fromMinutes(toMinutes(times.dayEnd) - 15)} none="Any time" />
      </label>
      {startTime && (
        <label className={label}>
          Duration
          <DurationSelectValue aria-label="Duration" className="w-32 bg-card" value={duration} onChange={onDuration} disabled={disabled} />
        </label>
      )}
    </>
  );
}
