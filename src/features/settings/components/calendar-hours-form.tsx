"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { DurationSelect } from "@/components/duration-select";
import { FormError } from "@/components/form-error";
import { TimeSelect } from "@/components/time-select";
import { Form } from "@/components/ui/form";
import { updateSettings } from "../actions";
import { calendarHoursFormSchema } from "../form-schemas";

type Props = { dayStart: string; dayEnd: string; defaultDurationMinutes: number };

/** "Calendar hours": the week calendar's visible day and the length a new job starts with. */
export function CalendarHoursForm({ dayStart, dayEnd, defaultDurationMinutes }: Props) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const form = useForm({ resolver: zodResolver(calendarHoursFormSchema), mode: "onTouched",
    defaultValues: { dayStart, dayEnd, defaultDurationMinutes: String(defaultDurationMinutes) } });
  const busy = form.formState.isSubmitting;

  const submit = form.handleSubmit(async (v) => {
    setError(null);
    const r = await updateSettings(v);
    if (!r.ok) return setError(r.error);
    toast.success("Calendar hours saved");
    router.refresh();
  });

  return (
    <Form {...form}>
      <Card>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <CardHeader>
            <CardTitle>Calendar hours</CardTitle>
            <CardDescription>The hours the week calendar shows; jobs must start and end inside them. A click on empty time books this long a job.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <div className="grid max-w-lg grid-cols-3 gap-3">
              <TimeSelect control={form.control} name="dayStart" label="Day starts" min="05:00" max="12:00" />
              <TimeSelect control={form.control} name="dayEnd" label="Day ends" min="14:00" max="23:00" />
              <DurationSelect control={form.control} name="defaultDurationMinutes" label="New job length" />
            </div>
            <FormError message={error} />
          </CardContent>
          <CardFooter><Button type="submit" variant="outline" className="bg-card" disabled={busy}>{busy ? "Saving…" : "Save"}</Button></CardFooter>
        </form>
      </Card>
    </Form>
  );
}
