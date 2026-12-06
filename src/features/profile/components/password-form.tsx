"use client";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { FieldRow } from "@/components/field-row";
import { FormError } from "@/components/form-error";
import { Form } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { changePassword } from "../actions";
import { changePasswordSchema } from "../schema";

const empty = { currentPassword: "", newPassword: "", confirm: "" };

/** Change your own password; other devices are signed out, this one stays. */
export function PasswordForm() {
  const [error, setError] = useState<string | null>(null);
  const form = useForm({ resolver: zodResolver(changePasswordSchema), mode: "onTouched", defaultValues: empty });
  const busy = form.formState.isSubmitting;

  const submit = form.handleSubmit(async (v) => {
    setError(null);
    const r = await changePassword(v);
    if (!r.ok) {
      if (r.field === "currentPassword") return form.setError("currentPassword", { message: r.error });
      return setError(r.error);
    }
    toast.success("Password changed");
    form.reset(empty);
  });

  return (
    <Form {...form}>
      <Card>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <CardHeader>
            <CardTitle>Password</CardTitle>
            <CardDescription>Changing it signs you out on your other devices.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <div className="flex max-w-md flex-col gap-3">
              <FieldRow control={form.control} name="currentPassword" label="Current password">
                {(f) => <Input {...f} type="password" autoComplete="current-password" />}
              </FieldRow>
              <FieldRow control={form.control} name="newPassword" label="New password">
                {(f) => <Input {...f} type="password" autoComplete="new-password" />}
              </FieldRow>
              <FieldRow control={form.control} name="confirm" label="Confirm new password">
                {(f) => <Input {...f} type="password" autoComplete="new-password" />}
              </FieldRow>
            </div>
            <FormError message={error} />
          </CardContent>
          <CardFooter><Button type="submit" variant="outline" className="bg-card" disabled={busy}>{busy ? "Changing…" : "Change password"}</Button></CardFooter>
        </form>
      </Card>
    </Form>
  );
}
