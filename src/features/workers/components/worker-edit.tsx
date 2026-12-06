"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { Worker } from "../queries";
import { WorkerDialog } from "./worker-dialog";

type Props = { slots: { id: number; label: string }[]; worker?: Worker; primary?: boolean };

/** Button that opens the add/edit dialog; the dialog remounts per open so it starts from saved values. */
export function WorkerEdit({ slots, worker, primary }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant={primary ? "default" : "outline"} className={primary ? undefined : "bg-card"} onClick={() => setOpen(true)}>
        {worker ? "Edit" : "Add worker"}
      </Button>
      {open && <WorkerDialog slots={slots} worker={worker} open onOpenChange={setOpen} />}
    </>
  );
}
