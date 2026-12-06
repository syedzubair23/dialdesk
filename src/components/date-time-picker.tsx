"use client";
import type { ComponentProps } from "react";
import { DatePicker } from "@/components/date-picker";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { QUARTER_HOURS, clockLabel } from "@/lib/date-labels";

type Props = Omit<ComponentProps<typeof DatePicker>, "value" | "onChange" | "min" | "max"> & {
  /** YYYY-MM-DDTHH:mm, team time zone. */
  value: string; onChange: (value: string) => void; minDate?: string;
  /** Show the day only; the time part of the value is kept as given. */
  dateOnly?: boolean;
};

const DEFAULT_TIME = "11:00";

/** A day (calendar) plus a time in 15-minute steps. Writes YYYY-MM-DDTHH:mm. */
export function DateTimePicker({ value, onChange, minDate, dateOnly, ...trigger }: Props) {
  const [date, time = DEFAULT_TIME] = value.split("T");
  const times = QUARTER_HOURS.includes(time) ? QUARTER_HOURS : [...QUARTER_HOURS, time].sort();
  return (
    <div className="flex flex-wrap gap-2">
      <DatePicker {...trigger} value={date} min={minDate} className="w-44" onChange={(d) => onChange(`${d}T${time}`)} />
      {!dateOnly && <Select value={time} onValueChange={(t) => onChange(`${date}T${t}`)} disabled={!date}>
        <SelectTrigger aria-label="Time" className="w-28"><SelectValue /></SelectTrigger>
        <SelectContent position="popper" className="max-h-64">
          {times.map((t) => <SelectItem key={t} value={t}>{clockLabel(t)}</SelectItem>)}
        </SelectContent>
      </Select>}
    </div>
  );
}
