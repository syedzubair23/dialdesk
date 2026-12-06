"use client";
import { Service } from "@/lib/labels";
import type { ReactNode } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { DateTimePicker } from "@/components/date-time-picker";
import { FieldRow } from "@/components/field-row";
import { Form } from "@/components/ui/form";
import { isoToLocalInput, tomorrowAt11Local } from "@/lib/dates";
import { followUpFormSchema } from "../follow-up-schema";
import type { OUTCOMES } from "../outcomes";

type Spec = (typeof OUTCOMES)[number];
type Props = { spec: Spec; pending: boolean; onSave: (followUpAt: string) => void; onCancel: () => void; children?: ReactNode };

/** Date + time + save row for call back / interested / booked (team time zone, 15-minute steps). */
export function FollowUpRow({ spec, pending, onSave, onCancel, children }: Props) {
  const form = useForm({
    resolver: zodResolver(followUpFormSchema), mode: "onTouched",
    // A booking needs only the service day (Start time sets the hour); end of day keeps today valid.
    defaultValues: { followUpAt: spec.value === "booked"
      ? `${isoToLocalInput(tomorrowAt11Local(new Date())).slice(0, 10)}T23:45`
      : isoToLocalInput(tomorrowAt11Local(new Date())) },
  });
  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit((v) => onSave(v.followUpAt))} className="flex flex-wrap items-start gap-2">
        <FieldRow control={form.control} name="followUpAt" label={spec.value === "booked" ? `${Service} date` : "Follow up on"}>
          {(f) => <DateTimePicker {...f} dateOnly={spec.value === "booked"} minDate={isoToLocalInput(new Date()).slice(0, 10)} />}
        </FieldRow>
        {children}
        <Button type="submit" className="mt-5.5" disabled={pending}>Save {spec.label.toLowerCase()}</Button>
        <Button type="button" variant="ghost" className="mt-5.5" disabled={pending} onClick={onCancel}>Cancel</Button>
      </form>
    </Form>
  );
}
