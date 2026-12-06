"use client";
import type { FieldPath, FieldValues } from "react-hook-form";
import type { AnyControl } from "@/components/field-row";
import { SelectField } from "@/components/select-field";
import { SelectItem } from "@/components/ui/select";
import { NO_WINDOW } from "../form-schemas";

type Props<T extends FieldValues> = { control: AnyControl<T>; name: FieldPath<T>; slots: { id: number; label: string }[] };

/** The optional "Time window" select shared by the job forms: a slot id as text, or None. */
export function SlotField<T extends FieldValues>({ control, name, slots }: Props<T>) {
  return (
    <SelectField control={control} name={name} label="Time window">
      <SelectItem value={NO_WINDOW}>None</SelectItem>
      {slots.map((s) => <SelectItem key={s.id} value={String(s.id)}>{s.label}</SelectItem>)}
    </SelectField>
  );
}
