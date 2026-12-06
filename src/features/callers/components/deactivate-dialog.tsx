"use client";
import { useState } from "react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Label } from "@/components/ui/label";
import { MenuEmpty } from "@/components/menu-empty";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Caller } from "../queries";

type Props = {
  caller: Caller; others: Caller[]; defaultTo: string; open: boolean; pending: boolean;
  onOpenChange: (open: boolean) => void; onConfirm: (handoverTo: string) => void;
};

/** Deactivation signs the person out everywhere and moves their leads to someone else. */
export function DeactivateDialog({ caller, others, defaultTo, open, pending, onOpenChange, onConfirm }: Props) {
  const [to, setTo] = useState(defaultTo);
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="max-h-[90dvh] overflow-y-auto">
        <AlertDialogHeader>
          <AlertDialogTitle>Deactivate {caller.name}?</AlertDialogTitle>
          <AlertDialogDescription>
            They are signed out everywhere and cannot sign in until reactivated.
            {caller.leads > 0 && ` Their ${caller.leads} lead${caller.leads === 1 ? "" : "s"}, with follow-ups, move to the person you choose.`}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="flex flex-col gap-1.5">
          <Label>Give their leads to</Label>
          <Select value={to} onValueChange={setTo}>
            <SelectTrigger aria-label="Give their leads to" className="w-full bg-card"><SelectValue /></SelectTrigger>
            <SelectContent>
              {others.length === 0 && <MenuEmpty>No other active person can take these leads</MenuEmpty>}
              {others.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
          <AlertDialogAction disabled={pending || !to} onClick={() => onConfirm(to)}
            variant="destructive">Deactivate</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
