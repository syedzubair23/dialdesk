"use client";
import type { ComponentProps } from "react";
import { useWatch, type FieldPath, type FieldValues } from "react-hook-form";
import type { AnyControl } from "@/components/field-row";
import { SelectField } from "@/components/select-field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { QUARTER_HOURS, fromMinutes, toMinutes } from "@/lib/time";

const NONE = "none";
const LAST = fromMinutes(23 * 60 + 45);

/** Quarter hours from `min` to `max`; a current value outside that range stays in the list so the field never shows blank. */
export function timeOptions(min = "00:00", max = LAST, current = ""): string[] {
  const list = QUARTER_HOURS.filter((t) => toMinutes(t) >= toMinutes(min) && toMinutes(t) <= toMinutes(max));
  return current && !list.includes(current) ? [...list, current].sort() : list;
}

type Range = { min?: string; max?: string; placeholder?: string; none?: string };
type FormProps<T extends FieldValues> = Range & { control: AnyControl<T>; name: FieldPath<T>; label: string; className?: string };

/** A team-time-zone `HH:MM` field in 15-minute steps (a shadcn Select via SelectField; never a native time input). `none` adds a choice that stores "". */
export function TimeSelect<T extends FieldValues>({ control, name, label, min, max, placeholder = "Pick a time", none, className }: FormProps<T>) {
  const current = String(useWatch({ control, name }) ?? "");
  return (
    <SelectField control={control} name={name} label={label} placeholder={placeholder} className={className} emptyValue={none ? NONE : undefined}>
      {none && <SelectItem value={NONE}>{none}</SelectItem>}
      {timeOptions(min, max, current).map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
    </SelectField>
  );
}

type ValueProps = Range & Omit<ComponentProps<typeof SelectTrigger>, "onChange" | "value"> & { value: string; onChange: (time: string) => void };

/** The same choices for the one caller that is not a react-hook-form form (the call outcome row). */
export function TimeSelectValue({ value, onChange, min, max, placeholder = "Pick a time", none, disabled, ...trigger }: ValueProps) {
  return (
    <Select value={value || (none ? NONE : "")} disabled={disabled} onValueChange={(v) => onChange(v === NONE ? "" : v)}>
      <SelectTrigger className="w-full" {...trigger}><SelectValue placeholder={placeholder} /></SelectTrigger>
      <SelectContent position="popper">
        {none && <SelectItem value={NONE}>{none}</SelectItem>}
        {timeOptions(min, max, value).map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}
