"use client";
import type { ComponentProps } from "react";
import { useWatch, type FieldPath, type FieldValues } from "react-hook-form";
import type { AnyControl } from "@/components/field-row";
import { SelectField } from "@/components/select-field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DURATIONS, durationLabel } from "@/lib/time";

/** The standard durations; a job's own unusual length (the value, as text) stays selectable. */
export function durationOptions(value: string) {
  const minutes = Number(value);
  return !minutes || DURATIONS.some((d) => d.value === minutes) ? DURATIONS
    : [...DURATIONS, { value: minutes, label: durationLabel(minutes) }].sort((a, b) => a.value - b.value);
}

type FormProps<T extends FieldValues> = { control: AnyControl<T>; name: FieldPath<T>; label: string; className?: string };

/** How long a job takes; the field holds the minutes as text. */
export function DurationSelect<T extends FieldValues>({ control, name, label, className }: FormProps<T>) {
  const current = String(useWatch({ control, name }) ?? "");
  return (
    <SelectField control={control} name={name} label={label} placeholder="Pick a duration" className={className}>
      {durationOptions(current).map((d) => <SelectItem key={d.value} value={String(d.value)}>{d.label}</SelectItem>)}
    </SelectField>
  );
}

type ValueProps = Omit<ComponentProps<typeof SelectTrigger>, "onChange" | "value"> & { value: string; onChange: (minutes: string) => void };

/** The same choices for the one caller that is not a react-hook-form form (the call outcome row). */
export function DurationSelectValue({ value, onChange, disabled, ...trigger }: ValueProps) {
  return (
    <Select value={value} disabled={disabled} onValueChange={onChange}>
      <SelectTrigger className="w-full" {...trigger}><SelectValue placeholder="Pick a duration" /></SelectTrigger>
      <SelectContent position="popper">
        {durationOptions(value).map((d) => <SelectItem key={d.value} value={String(d.value)}>{d.label}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}
