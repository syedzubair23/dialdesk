"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FormError } from "@/components/form-error";
import { authClient } from "@/lib/auth-client";

/** For accounts with no password: offer a reset link so they can set one. */
export function GooglePassword({ email }: { email: string }) {
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send() {
    setBusy(true);
    setError(null);
    try {
      const r = await authClient.requestPasswordReset({ email, redirectTo: "/reset-password" });
      if (r?.error) setError("Couldn't send the email. Try again.");
      else setSent(true);
    } catch {
      setError("Couldn't send the email. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Password</CardTitle>
        <CardDescription>You sign in with Google</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {sent ? (
          <p className="text-muted-foreground">Check your email for a link to set a password.</p>
        ) : (
          <div><Button type="button" variant="outline" className="bg-card" disabled={busy} onClick={send}>Email me a link to set a password</Button></div>
        )}
        <FormError message={error} />
      </CardContent>
    </Card>
  );
}
