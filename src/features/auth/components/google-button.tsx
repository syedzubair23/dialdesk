"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";

export function GoogleButton() {
  const [busy, setBusy] = useState(false);
  async function signIn() {
    setBusy(true);
    await authClient.signIn.social({ provider: "google", callbackURL: "/next", errorCallbackURL: "/sign-in" });
    setBusy(false);
  }
  return (
    <Button type="button" variant="outline" className="w-full bg-card" onClick={signIn} disabled={busy}>
      Continue with Google
    </Button>
  );
}
