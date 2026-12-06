"use client";
import type { ControllerRenderProps, FieldPath, FieldValues, Control } from "react-hook-form";
import type { ReactNode } from "react";
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";

/** A form control whatever its parsed (output) type is. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyControl<T extends FieldValues> = Control<T, any, any>;
type Text<T extends FieldValues> = Omit<ControllerRenderProps<T, FieldPath<T>>, "value"> & { value: string };
type Props<T extends FieldValues> = {
  control: AnyControl<T>; name: FieldPath<T>; label: ReactNode; className?: string;
  children: (field: Text<T>) => ReactNode;
};

/** Label, control and the field's own error message, wired to react-hook-form. */
export function FieldRow<T extends FieldValues>({ control, name, label, className, children }: Props<T>) {
  return (
    <FormField control={control} name={name} render={({ field }) => (
      <FormItem className={className}>
        <FormLabel>{label}</FormLabel>
        <FormControl>{children({ ...field, value: String(field.value ?? "") }) as React.ReactElement}</FormControl>
        <FormMessage />
      </FormItem>
    )} />
  );
}
