"use client";
import { MoreHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { canTransition } from "../rules";
import type { Job } from "../types";
import type { OnAction } from "./job-actions";

type Props = { job: Job; slipHref: string | null; onAction: OnAction };

/** The "more" menu: Reschedule, Unassign, Send slip, Open. Only what the job's status allows. */
export function JobMenu({ job, slipHref, onAction }: Props) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="icon" className="bg-card size-10 md:size-8" aria-label="More actions"><MoreHorizontal /></Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {canTransition(job.status, "reschedule") && <DropdownMenuItem onSelect={() => onAction("reschedule", job)}>Reschedule</DropdownMenuItem>}
        {canTransition(job.status, "unassign") && <DropdownMenuItem onSelect={() => onAction("unassign", job)}>Unassign</DropdownMenuItem>}
        {job.status === "assigned" && (slipHref
          ? <DropdownMenuItem asChild><a href={slipHref} target="_blank" rel="noreferrer">Send slip</a></DropdownMenuItem>
          : <DropdownMenuItem disabled>Send slip (no worker phone)</DropdownMenuItem>)}
        <DropdownMenuItem onSelect={() => onAction("open", job)}>Open</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
