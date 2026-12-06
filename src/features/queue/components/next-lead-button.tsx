"use client";
import { FormError } from "@/components/form-error";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { takeNextLead } from "../actions";

import type { QueueRegion } from "../filters";

export function NextLeadButton({ regions }: { regions: readonly QueueRegion[] }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="flex flex-col items-start gap-2">
      <Button size="lg" disabled={pending} onClick={() => start(async () => {
        const r = await takeNextLead(regions);
        setError(r.ok ? null : r.error);
      })}>
        {pending ? "Finding a lead…" : "Next lead"}
      </Button>
      <FormError message={error} />
    </div>
  );
}
