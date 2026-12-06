"use client";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/confirm-dialog";
import type { Caller } from "@/features/callers/queries";
import { reassignLead } from "../actions";

const QUEUE = "queue";
type Props = { leadId: number; version: number; ownerId: string | null; callers: Caller[] };

/** Admin only: give a lead to another caller, or put it back in the queue. */
export function ReassignForm({ leadId, version, ownerId, callers }: Props) {
  const [to, setTo] = useState(ownerId ?? QUEUE);
  const [confirming, setConfirming] = useState(false);
  const [pending, start] = useTransition();
  const target = to === QUEUE ? "the queue" : callers.find((c) => c.id === to)?.name ?? "them";
  const save = () => start(async () => {
    const r = await reassignLead({ leadId, version, toUserId: to === QUEUE ? null : to });
    if (r.ok) toast.success(`Lead moved to ${target}`); else toast.error(r.error);
    setConfirming(false);
  });
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-sm font-semibold">Owner</h2>
      <div className="flex flex-wrap items-center gap-2">
        <Select value={to} onValueChange={setTo}>
          <SelectTrigger aria-label="Owner" className="w-56 bg-card"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={QUEUE}>Nobody (back to the queue)</SelectItem>
            {callers.filter((c) => c.active).map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Button variant="outline" className="bg-card" disabled={pending || to === (ownerId ?? QUEUE)} onClick={() => setConfirming(true)}>Reassign</Button>
      </div>
      <ConfirmDialog open={confirming} pending={pending} onOpenChange={setConfirming} onConfirm={save}
        title={`Move this lead to ${target}?`} confirm="Move lead"
        body="The current owner loses it, including its follow-up. Call history stays with the lead." />
    </section>
  );
}
