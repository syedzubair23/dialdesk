"use client";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { FieldRow } from "@/components/field-row";
import { FormDialog } from "@/components/form-dialog";
import { Form } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { FormError } from "@/components/form-error";
import { setPasswordAction } from "../actions";
import { passwordSchema } from "../schema";

type Props = { userId: string; name: string; open: boolean; onOpenChange: (open: boolean) => void };

/** The server password rule, without the user id the dialog already knows. */
const formSchema = passwordSchema.pick({ password: true });

export function SetPasswordDialog({ userId, name, open, onOpenChange }: Props) {
  const [error, setError] = useState<string | null>(null);
  const form = useForm({ resolver: zodResolver(formSchema), mode: "onTouched", defaultValues: { password: "" } });

  const save = form.handleSubmit(async ({ password }) => {
    const r = await setPasswordAction({ userId, password });
    setError(r.ok ? null : r.error);
    if (r.ok) { form.reset(); onOpenChange(false); }
  });

  return (
    <Form {...form}>
      <FormDialog open={open} onOpenChange={onOpenChange} size="sm" onSubmit={save}
        title={`Set a password for ${name}`}
        description="Tell them the password yourself. They can change it with Forgot password."
        footer={<>
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="submit" disabled={form.formState.isSubmitting}>Save password</Button>
        </>}>
        <FieldRow control={form.control} name="password" label="New password">
          {(f) => <Input {...f} type="text" autoComplete="off" placeholder="At least 10 characters" maxLength={200} />}
        </FieldRow>
        <FormError message={error} />
      </FormDialog>
    </Form>
  );
}
