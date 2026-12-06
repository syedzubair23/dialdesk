"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { toggleWorker } from "../actions";
import type { Worker } from "../queries";

/** Deactivate (confirmed: upcoming jobs return to the backlog) or reactivate. */
export function WorkerToggle({ worker, upcoming }: { worker: Worker; upcoming: number }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();

  const run = (active: boolean) => start(async () => {
    const r = await toggleWorker({ id: worker.id, version: worker.version, active });
    setOpen(false);
    if (!r.ok) return void toast.error(r.error);
    const n = r.returnedJobs ?? 0;
    toast.success(active ? `${worker.name} is active again`
      : n > 0 ? `${worker.name} deactivated. ${n} job${n === 1 ? "" : "s"} back in the backlog.` : `${worker.name} deactivated`);
    router.refresh();
  });

  if (!worker.active) return <Button variant="outline" className="bg-card" disabled={pending} onClick={() => run(true)}>Reactivate</Button>;
  return (
    <>
      <Button variant="outline" className="bg-card" disabled={pending} onClick={() => setOpen(true)}>Deactivate</Button>
      <ConfirmDialog open={open} pending={pending} danger onOpenChange={setOpen}
        title={`Deactivate ${worker.name}?`}
        body={`${worker.name}'s ${upcoming} upcoming job${upcoming === 1 ? "" : "s"} go back to the backlog.`}
        confirm="Deactivate" onConfirm={() => run(false)} />
    </>
  );
}
