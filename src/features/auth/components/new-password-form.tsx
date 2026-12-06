"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Form } from "@/components/ui/form";
import { authClient } from "@/lib/auth-client";
import { authErrorMessage } from "../messages";
import { newPasswordSchema } from "../form-schemas";
import { FormError } from "@/components/form-error";
import { TextField } from "./text-field";

export function NewPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const form = useForm({ resolver: zodResolver(newPasswordSchema), mode: "onTouched", defaultValues: { password: "" } });

  const onSubmit = form.handleSubmit(async ({ password }) => {
    const { error } = await authClient.resetPassword({ newPassword: password, token });
    if (error) return setError(authErrorMessage(error.code));
    router.replace("/sign-in");
  });

  return (
    <Form {...form}>
      <form method="post" onSubmit={onSubmit} className="flex flex-col gap-3">
        <FormError message={error} />
        <TextField control={form.control} name="password" label="New password" type="password" autoComplete="new-password" />
        <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>Save password</Button>
      </form>
    </Form>
  );
}
