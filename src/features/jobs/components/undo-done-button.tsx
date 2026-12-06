"use client";
import { SERVICE } from "@/lib/labels";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { undoDone } from "../actions";
import type { Job } from "../types";

/** Takes back a Done after a confirm; an unchanged plan gets its dates back and an untouched next job is removed. */
export function UndoDoneButton({ job }: { job: Pick<Job, "id" | "version"> }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();

  const run = () => start(async () => {
    const r = await undoDone({ jobId: job.id, version: job.version });
    setOpen(false);
    router.refresh();
    if (!r.ok) return void toast.error(r.error);
    toast.success("Job is back to assigned");
    if (r.planKept) toast.warning("The plan changed since then, so its dates were left as they are.");
    if (r.keptNextJob) toast.warning(`The next ${SERVICE} was already changed; check it on the schedule.`);
  });

  return (
    <>
      <Button variant="outline" className="bg-card self-start" disabled={pending} onClick={() => setOpen(true)}>Undo done</Button>
      <ConfirmDialog open={open} pending={pending} onOpenChange={setOpen} title="Undo done?"
        body="The plan's dates go back to what they were." confirm="Undo done" onConfirm={run} />
    </>
  );
}
