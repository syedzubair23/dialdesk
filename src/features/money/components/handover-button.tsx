"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { HandoverDialog } from "./handover-dialog";

type Props = { workerId: number; workerName: string; today: string; size?: "sm" | "default" };

/** "Record hand-over" outline button that opens the hand-over dialog for one worker. */
export function HandoverButton({ workerId, workerName, today, size = "sm" }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button type="button" variant="outline" size={size} className="bg-card" onClick={() => setOpen(true)}>Record hand-over</Button>
      {open && <HandoverDialog workerId={workerId} workerName={workerName} today={today} open onOpenChange={setOpen} />}
    </>
  );
}
