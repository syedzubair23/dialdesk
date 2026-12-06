"use client";
import type { FieldPath, FieldValues } from "react-hook-form";
import type { AnyControl } from "@/components/field-row";
import { FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useReceiptsEnabled } from "../receipts/receipts-context";
import { ReceiptPreview } from "./receipt-preview";

type Props<T extends FieldValues> = { control: AnyControl<T> };
const ACCEPT = "image/jpeg,image/png,image/webp";

/** Optional photo or screenshot of the receipt (no `capture`, so phones offer the gallery as well as the camera). Uploaded only when the payment is saved; disabled until a Blob store is connected. */
export function ReceiptField<T extends FieldValues & { receipt?: File | null }>({ control }: Props<T>) {
  const enabled = useReceiptsEnabled();
  return (
    <FormField control={control} name={"receipt" as FieldPath<T>} render={({ field }) => (
      <FormItem>
        <FormLabel>Receipt photo (optional)</FormLabel>
        <FormControl>
          {field.value
            ? <ReceiptPreview file={field.value as File} onRemove={() => field.onChange(null)} />
            : <Input type="file" accept={ACCEPT} disabled={!enabled} name={field.name} ref={field.ref}
                onBlur={field.onBlur} onChange={(e) => field.onChange(e.target.files?.[0] ?? null)} />}
        </FormControl>
        {!enabled && <FormDescription>Receipt uploads aren&apos;t set up yet</FormDescription>}
        <FormMessage />
      </FormItem>
    )} />
  );
}
