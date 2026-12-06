"use client";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Form } from "@/components/ui/form";
import { authClient } from "@/lib/auth-client";
import { requestResetSchema } from "../form-schemas";
import { TextField } from "./text-field";

export function RequestResetForm() {
  const [sent, setSent] = useState(false);
  const form = useForm({ resolver: zodResolver(requestResetSchema), mode: "onTouched", defaultValues: { email: "" } });

  const onSubmit = form.handleSubmit(async ({ email }) => {
    await authClient.requestPasswordReset({ email, redirectTo: "/reset-password" });
    setSent(true); // same message whether or not the email exists
  });

  if (sent) return <p className="text-muted-foreground">If that email has been invited, a reset link is on its way.</p>;
  return (
    <Form {...form}>
      <form method="post" onSubmit={onSubmit} className="flex flex-col gap-3">
        <TextField control={form.control} name="email" label="Email" type="email" autoComplete="email" />
        <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>Send reset link</Button>
      </form>
    </Form>
  );
}
