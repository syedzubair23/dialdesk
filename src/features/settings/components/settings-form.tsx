"use client";
import { SERVICE, SERVICES } from "@/lib/labels";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { FieldRow } from "@/components/field-row";
import { FormError } from "@/components/form-error";
import { Form } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { updateSettings } from "../actions";
import { repeatFormSchema } from "../form-schemas";

type Props = { defaultIntervalDays: number; remindDaysBefore: number };

const digits = (v: string) => v.replace(/\D/g, "").slice(0, 3);

/** "Repeat services": the default interval and how early reminders start. */
export function SettingsForm({ defaultIntervalDays, remindDaysBefore }: Props) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const form = useForm({ resolver: zodResolver(repeatFormSchema), mode: "onTouched",
    defaultValues: { defaultIntervalDays: String(defaultIntervalDays), remindDaysBefore: String(remindDaysBefore) } });
  const busy = form.formState.isSubmitting;

  const submit = form.handleSubmit(async (v) => {
    setError(null);
    const r = await updateSettings(v);
    if (!r.ok) return setError(r.error);
    toast.success(`Repeat ${SERVICE} settings saved`);
    router.refresh();
  });

  return (
    <Form {...form}>
      <Card>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <CardHeader>
            <CardTitle>{`Repeat ${SERVICES}`}</CardTitle>
            <CardDescription>{`New plans start with this interval. Reminders appear this many days before a ${SERVICE} is due.`}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <div className="grid max-w-md grid-cols-2 gap-3">
              <FieldRow control={form.control} name="defaultIntervalDays" label="Default interval (days)">
                {(f) => <Input {...f} inputMode="numeric" autoComplete="off" onChange={(e) => f.onChange(digits(e.target.value))} />}
              </FieldRow>
              <FieldRow control={form.control} name="remindDaysBefore" label="Remind days before">
                {(f) => <Input {...f} inputMode="numeric" autoComplete="off" onChange={(e) => f.onChange(digits(e.target.value))} />}
              </FieldRow>
            </div>
            <FormError message={error} />
          </CardContent>
          <CardFooter><Button type="submit" variant="outline" className="bg-card" disabled={busy}>{busy ? "Saving…" : "Save"}</Button></CardFooter>
        </form>
      </Card>
    </Form>
  );
}
