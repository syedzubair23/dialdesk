"use client";
import { useState, useTransition } from "react";
import { MoreHorizontal } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ConfirmDialog } from "@/components/confirm-dialog";
import type { Caller } from "../queries";
import { deleteInviteAction, sendAccessEmailAction, setActiveAction, setRoleAction } from "../actions";
import { DeactivateDialog } from "./deactivate-dialog";
import { SetPasswordDialog } from "./set-password-dialog";

type Props = { caller: Caller; selfId: string; everyone: Caller[] };
type Open = "password" | "role" | "deactivate" | "reactivate" | "delete" | null;

export function CallerActions({ caller, selfId, everyone }: Props) {
  const [open, setOpen] = useState<Open>(null);
  const [pending, start] = useTransition();
  const isSelf = caller.id === selfId;
  const others = everyone.filter((c) => c.active && c.id !== caller.id);
  const toRole = caller.role === "admin" ? "caller" : "admin";

  const run = (action: () => Promise<{ ok: boolean; error?: string; message?: string }>, done: string) => start(async () => {
    const r = await action();
    if (r.ok) toast.success(r.message ?? done); else toast.error(r.error ?? "Something went wrong");
    setOpen(null);
  });

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label={`Actions for ${caller.name}`} disabled={pending}><MoreHorizontal aria-hidden /></Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {caller.active && (
            <DropdownMenuItem onSelect={() => run(() => sendAccessEmailAction({ userId: caller.id }), "Email sent")}>
              {caller.invited ? "Resend invite" : "Send password reset link"}
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onSelect={() => setOpen("password")}>Set password</DropdownMenuItem>
          {!isSelf && <DropdownMenuItem onSelect={() => setOpen("role")}>{toRole === "admin" ? "Make admin" : "Make caller"}</DropdownMenuItem>}
          {!isSelf && caller.active && <DropdownMenuItem variant="destructive" onSelect={() => setOpen("deactivate")}>Deactivate</DropdownMenuItem>}
          {!isSelf && !caller.active && <DropdownMenuItem onSelect={() => setOpen("reactivate")}>Reactivate</DropdownMenuItem>}
          {!isSelf && caller.invited && caller.leads === 0 && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onSelect={() => setOpen("delete")}>Delete invite</DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <SetPasswordDialog userId={caller.id} name={caller.name} open={open === "password"} onOpenChange={(o) => setOpen(o ? "password" : null)} />
      <ConfirmDialog open={open === "role"} pending={pending} onOpenChange={(o) => setOpen(o ? "role" : null)}
        title={toRole === "admin" ? `Make ${caller.name} an admin?` : `Make ${caller.name} a caller?`}
        body={toRole === "admin" ? "Admins see every lead and can invite, deactivate and reassign." : "They will only see their own leads."}
        confirm={toRole === "admin" ? "Make admin" : "Make caller"}
        onConfirm={() => run(() => setRoleAction({ userId: caller.id, role: toRole }), "Role changed")} />
      <ConfirmDialog open={open === "reactivate"} pending={pending} onOpenChange={(o) => setOpen(o ? "reactivate" : null)}
        title={`Reactivate ${caller.name}?`} body="They can sign in again." confirm="Reactivate"
        onConfirm={() => run(() => setActiveAction({ userId: caller.id, active: true }), "Reactivated")} />
      <ConfirmDialog open={open === "delete"} pending={pending} danger onOpenChange={(o) => setOpen(o ? "delete" : null)}
        title={`Delete the invite for ${caller.email}?`}
        body="They haven't used their account yet, so nothing else is lost. Their invite link stops working. You can invite the right email afterwards."
        confirm="Delete invite"
        onConfirm={() => run(() => deleteInviteAction({ userId: caller.id }), "Invite deleted")} />
      {open === "deactivate" && (
        <DeactivateDialog caller={caller} others={others} defaultTo={others.some((c) => c.id === selfId) ? selfId : others[0]?.id ?? ""}
          open pending={pending} onOpenChange={(o) => setOpen(o ? "deactivate" : null)}
          onConfirm={(to) => run(() => setActiveAction({ userId: caller.id, active: false, handoverTo: to }), "Deactivated")} />
      )}
    </>
  );
}
