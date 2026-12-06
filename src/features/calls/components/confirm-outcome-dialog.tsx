"use client";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import type { Outcome } from "../outcomes";

// Outcomes that end a lead get a confirmation step (owner's rule: harsh actions are confirmed).
export const CONFIRM: Partial<Record<Outcome, { title: string; body: string; danger?: boolean }>> = {
  dnc: { title: "Mark as do not call?", body: "Nobody will be asked to call this person again, including other leads with the same phone number.", danger: true },
  wrong_number: { title: "Mark this number as wrong?", body: "The lead leaves the queue and is closed as not interested." },
  not_interested: { title: "Mark as not interested?", body: "The lead is closed and will not come back as a follow-up." },
};

type Props = { outcome: Outcome | null; pending: boolean; onConfirm: () => void; onCancel: () => void };

export function ConfirmOutcomeDialog({ outcome, pending, onConfirm, onCancel }: Props) {
  const spec = outcome ? CONFIRM[outcome] : undefined;
  return (
    <AlertDialog open={Boolean(spec)} onOpenChange={(open) => { if (!open) onCancel(); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{spec?.title}</AlertDialogTitle>
          <AlertDialogDescription>{spec?.body}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
          <AlertDialogAction disabled={pending} onClick={onConfirm}
            variant={spec?.danger ? "destructive" : "default"}>
            Confirm
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
