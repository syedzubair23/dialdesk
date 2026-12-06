"use client";
import type { ComponentProps } from "react";
import type { FieldPath, FieldValues } from "react-hook-form";
import { FieldRow, type AnyControl } from "@/components/field-row";
import { Input } from "@/components/ui/input";

type Props<T extends FieldValues> = Omit<ComponentProps<"input">, "name" | "value"> & {
  control: AnyControl<T>; name: FieldPath<T>; label: string;
};

/** Label, input and the field's error under it, wired to react-hook-form. */
export function TextField<T extends FieldValues>({ control, name, label, ...input }: Props<T>) {
  return <FieldRow control={control} name={name} label={label}>{(f) => <Input {...input} {...f} />}</FieldRow>;
}
