"use client";
import type { ReactNode } from "react";
import type { FieldPath, FieldValues } from "react-hook-form";
import type { AnyControl } from "@/components/field-row";
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectTrigger, SelectValue } from "@/components/ui/select";

type Props<T extends FieldValues> = {
  control: AnyControl<T>; name: FieldPath<T>; label: string; placeholder?: string; className?: string;
  /** The item value shown while the field holds "" (Radix items can't be empty). Choosing it stores "". */
  emptyValue?: string;
  children: ReactNode;
};

/** A label, a Select and the field's error. FormControl wraps the trigger so id, aria-invalid and focus-on-error reach it. */
export function SelectField<T extends FieldValues>({ control, name, label, placeholder, className, emptyValue, children }: Props<T>) {
  return (
    <FormField control={control} name={name} render={({ field }) => (
      <FormItem className={className}>
        <FormLabel>{label}</FormLabel>
        <Select value={String(field.value ?? "") || emptyValue || ""}
          onValueChange={(v) => field.onChange(v === emptyValue ? "" : v)}>
          <FormControl>
            <SelectTrigger aria-label={label} className="w-full" ref={field.ref} onBlur={field.onBlur}><SelectValue placeholder={placeholder} /></SelectTrigger>
          </FormControl>
          <SelectContent position="popper">{children}</SelectContent>
        </Select>
        <FormMessage />
      </FormItem>
    )} />
  );
}
