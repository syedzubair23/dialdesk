"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Form } from "@/components/ui/form";
import { authClient } from "@/lib/auth-client";
import { authErrorMessage } from "../messages";
import { signInSchema } from "../form-schemas";
import { FormError } from "@/components/form-error";
import { TextField } from "./text-field";

export function SignInForm({ initialError }: { initialError: string | null }) {
  const router = useRouter();
  const [error, setError] = useState(initialError);
  const form = useForm({ resolver: zodResolver(signInSchema), mode: "onTouched", defaultValues: { email: "", password: "" } });

  const onSubmit = form.handleSubmit(async (values) => {
    const { error } = await authClient.signIn.email(values);
    if (error) return setError(authErrorMessage(error.code));
    router.replace("/next");
  });

  return (
    <Form {...form}>
      <form method="post" onSubmit={onSubmit} className="flex flex-col gap-3">
        <FormError message={error} />
        <TextField control={form.control} name="email" label="Email" type="email" autoComplete="email" />
        <TextField control={form.control} name="password" label="Password" type="password" autoComplete="current-password" />
        <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>{form.formState.isSubmitting ? "Signing in…" : "Sign in"}</Button>
        <Link href="/reset-password" className="text-muted-foreground underline-offset-4 hover:underline">Forgot password?</Link>
      </form>
    </Form>
  );
}
