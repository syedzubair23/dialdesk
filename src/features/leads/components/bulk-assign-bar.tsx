"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Caller } from "@/features/callers/queries";
import type { LeadVersion } from "../reassign";
import { reassignLeads } from "../actions";

const QUEUE = "queue";
const plural = (n: number) => `${n} lead${n === 1 ? "" : "s"}`;

/** Admin, All leads: appears once rows are selected. Moves them all to one caller or back to the queue. */
export function BulkAssignBar({ selected, callers, onDone }: { selected: LeadVersion[]; callers: Caller[]; onDone: () => void }) {
  const router = useRouter();
  const [to, setTo] = useState<string>("");
  const [confirming, setConfirming] = useState(false);
  const [pending, start] = useTransition();
  const target = to === QUEUE ? "the queue" : callers.find((c) => c.id === to)?.name ?? "";

  const assign = () => start(async () => {
    const r = await reassignLeads({ items: selected, toUserId: to === QUEUE ? null : to });
    setConfirming(false);
    if (!r.ok) { toast.error(r.error); return; }
    if (r.moved) toast.success(`Moved ${plural(r.moved)} to ${target}`);
    if (r.skipped) toast.warning(`${plural(r.skipped)} skipped: changed since this page loaded. Check them and try again.`);
    onDone();
    router.refresh();
  });

  return (
    // Floats over the page so rows never shift under the cursor while picking them.
    // bottom-20 clears the phone tab bar; on desktop it sits near the bottom edge.
    <div role="region" aria-label="Selected leads"
      className="fixed inset-x-4 bottom-20 z-20 mx-auto flex max-w-2xl flex-wrap items-center gap-2 rounded-(--radius-control) border bg-card px-3 py-2 shadow-[0_8px_24px_-8px_rgb(17_17_17/0.25)] md:bottom-6 md:left-56 md:right-0 md:w-fit">
      <p className="text-sm font-medium tabular-nums">{selected.length} selected</p>
      <Select value={to} onValueChange={setTo}>
        <SelectTrigger aria-label="Assign to" className="w-56 max-w-full bg-card"><SelectValue placeholder="Assign to…" /></SelectTrigger>
        <SelectContent>
          <SelectItem value={QUEUE}>Nobody (back to the queue)</SelectItem>
          {callers.filter((c) => c.active).map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
        </SelectContent>
      </Select>
      <Button disabled={!to || pending} onClick={() => setConfirming(true)}>Assign</Button>
      <Button variant="ghost" className="ml-auto" onClick={onDone}>Clear</Button>
      <ConfirmDialog open={confirming} pending={pending} onOpenChange={setConfirming} onConfirm={assign}
        title={`Move ${plural(selected.length)} to ${target}?`} confirm="Move leads"
        body="Current owners lose them, including their follow-ups. Call history stays with each lead." />
    </div>
  );
}
