"use client";
import { useState } from "react";
import { Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { EditableLead } from "../lead-form-schema";
import { LeadFormDialog } from "./lead-form-dialog";

/** "Add lead": admins pass `owners` to choose who gets it; a caller's new lead is their own. */
export function AddLeadButton({ owners }: { owners?: { id: string; name: string }[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}><Plus aria-hidden /> Add lead</Button>
      {open && <LeadFormDialog open={open} onOpenChange={setOpen} owners={owners} />}
    </>
  );
}

export function EditLeadButton({ lead }: { lead: EditableLead }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" size="sm" className="bg-card" onClick={() => setOpen(true)}><Pencil aria-hidden /> Edit details</Button>
      {open && <LeadFormDialog key={lead.version} open={open} onOpenChange={setOpen} lead={lead} />}
    </>
  );
}
