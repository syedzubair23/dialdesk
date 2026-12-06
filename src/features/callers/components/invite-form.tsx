"use client";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Form } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { SelectItem } from "@/components/ui/select";
import { FieldRow } from "@/components/field-row";
import { SelectField } from "@/components/select-field";
import { FormError } from "@/components/form-error";
import { inviteAction } from "../actions";
import { inviteSchema } from "../schema";

export function InviteForm() {
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const form = useForm({ resolver: zodResolver(inviteSchema), mode: "onTouched", defaultValues: { name: "", email: "", role: "caller" as const } });

  const onSubmit = form.handleSubmit(async (values) => {
    const r = await inviteAction(values);
    setError(r.ok ? null : r.error);
    setMessage(r.ok ? r.message ?? null : null);
    if (r.ok) form.reset();
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Invite someone</CardTitle>
        <CardDescription>They get an email to set a password, or can sign in with Google using this email.</CardDescription>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form method="post" onSubmit={onSubmit} className="flex flex-wrap items-start gap-3">
            <FieldRow control={form.control} name="name" label="Name" className="w-48">{(f) => <Input {...f} maxLength={100} />}</FieldRow>
            <FieldRow control={form.control} name="email" label="Email" className="w-64">{(f) => <Input {...f} type="email" maxLength={200} />}</FieldRow>
            <SelectField control={form.control} name="role" label="Role" className="w-32">
              <SelectItem value="caller">Caller</SelectItem><SelectItem value="admin">Admin</SelectItem>
            </SelectField>
            <Button type="submit" className="mt-5.5" disabled={form.formState.isSubmitting}>{form.formState.isSubmitting ? "Inviting…" : "Invite"}</Button>
          </form>
        </Form>
        <div className="mt-3 flex flex-col gap-2">
          <FormError message={error} />
          {message && <p role="status" className="text-muted-foreground">{message}</p>}
        </div>
      </CardContent>
    </Card>
  );
}
