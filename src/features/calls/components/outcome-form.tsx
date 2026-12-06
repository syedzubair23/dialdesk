"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormError } from "@/components/form-error";
import { logOutcome } from "../actions";
import { OUTCOMES, type Outcome } from "../outcomes";
import { CONFIRM, ConfirmOutcomeDialog } from "./confirm-outcome-dialog";
import { FollowUpRow } from "./follow-up-row";
import { OutcomeButtons } from "./outcome-buttons";
import type { ScheduleTimes } from "@/features/jobs/schedule-times";
import { BookingTime } from "./booking-time";
import { SlotSelect, type SlotOption } from "./slot-select";

import type { QueueRegion } from "@/features/queue/filters";

type Props = { leadId: number; version: number; claimNext?: boolean; regions?: readonly QueueRegion[]; slots?: SlotOption[]; times?: ScheduleTimes };

/** No answer saves in one click; dated outcomes ask for a date; lead-ending outcomes ask to confirm. */
export function OutcomeForm({ leadId, version, claimNext, regions, slots = [], times }: Props) {
  const [selected, setSelected] = useState<Outcome | null>(null);
  const [note, setNote] = useState("");
  const [slotId, setSlotId] = useState<number | null>(null);
  const [startTime, setStartTime] = useState("");
  const [duration, setDuration] = useState(String(times?.defaultDurationMinutes ?? 90));
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const spec = OUTCOMES.find((o) => o.value === selected);

  const submit = (outcome: Outcome, followUpAt?: string) => start(async () => {
    const r = await logOutcome({ leadId, version, outcome, note: note || undefined, followUpAt,
      slotId: outcome === "booked" ? slotId ?? undefined : undefined,
      startTime: outcome === "booked" && startTime ? startTime : undefined,
      durationMinutes: outcome === "booked" && startTime ? Number(duration) : undefined }, { claimNext, regions });
    setError(r.ok ? null : r.error);
    setSelected(null);
    if (r.ok) { setNote(""); setStartTime(""); toast.success(`Saved: ${OUTCOMES.find((o) => o.value === outcome)!.label}`); }
  });

  const pick = (o: Outcome) => {
    if (CONFIRM[o] || OUTCOMES.find((x) => x.value === o)!.needsDate) setSelected(o);
    else submit(o);
  };

  return (
    <section aria-label="Log the call" className="flex flex-col gap-3 border-t pt-5">
      <Input aria-label="Note" placeholder="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} />
      <OutcomeButtons selected={selected} disabled={pending} onPick={pick} />
      {spec?.needsDate && (
        <FollowUpRow spec={spec} pending={pending}
          onSave={(at) => submit(spec.value, at)} onCancel={() => setSelected(null)}>
          {spec.value === "booked" && times && (
            <BookingTime times={times} startTime={startTime} duration={duration} disabled={pending} onStartTime={setStartTime} onDuration={setDuration} />
          )}
          {spec.value === "booked" && slots.length > 0 && (
            <SlotSelect slots={slots} value={slotId} disabled={pending} onChange={setSlotId} />
          )}
        </FollowUpRow>
      )}
      <ConfirmOutcomeDialog outcome={selected && CONFIRM[selected] ? selected : null} pending={pending}
        onConfirm={() => submit(selected!)} onCancel={() => setSelected(null)} />
      {error && (
        <div className="flex flex-wrap items-center gap-2">
          <FormError message={error} />
          <Button variant="outline" className="bg-card" onClick={() => router.refresh()}>Reload</Button>
        </div>
      )}
    </section>
  );
}
