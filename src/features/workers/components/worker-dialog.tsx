"use client";
import config from "@config";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Form } from "@/components/ui/form";
import { FormDialog } from "@/components/form-dialog";
import { FormError } from "@/components/form-error";
import { formatCnic } from "@/lib/input-masks";
import { saveWorker } from "../actions";
import { workerFormSchema, type WorkerFormParsed, type WorkerFormValues } from "../form-schema";
import type { Worker } from "../queries";
import { SlotGrid } from "./slot-grid";
import { WorkerFields } from "./worker-fields";

type Props = { slots: { id: number; label: string }[]; worker?: Worker; open: boolean; onOpenChange: (open: boolean) => void };

/** Add or edit a worker. Fields validate on blur; server errors show inline and the typed values stay. */
export function WorkerDialog({ slots, worker, open, onOpenChange }: Props) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const form = useForm<WorkerFormValues, unknown, WorkerFormParsed>({
    resolver: zodResolver(workerFormSchema), mode: "onTouched",
    defaultValues: {
      name: worker?.name ?? "", phone: worker?.phone ?? "", id_number: config.worker.idFormat === "cnic" ? formatCnic(worker?.id_number ?? "") : worker?.id_number ?? "", area: worker?.area ?? "", region: worker?.region ?? "",
      notes: worker?.notes ?? "", dailyRate: worker?.daily_rate == null ? "" : String(worker.daily_rate), slots: worker?.slots ?? [],
    },
  });

  const slotsValue = useWatch({ control: form.control, name: "slots" });

  const onValid = async (values: WorkerFormParsed) => {
    const r = await saveWorker({ ...(worker ? { id: worker.id, version: worker.version } : {}), ...values });
    if (!r.ok) return setError(r.error);
    setError(null);
    toast.success(worker ? "Worker saved" : "Worker added");
    onOpenChange(false);
    router.refresh();
  };

  return (
    <Form {...form}>
      <FormDialog open={open} onOpenChange={onOpenChange} size="lg" onSubmit={form.handleSubmit(onValid)}
        title={worker ? `Edit ${worker.name}` : "Add worker"}
        description="Workers never sign in. Their phone is for you to call or message."
        footer={<>
          <Button type="button" variant="outline" className="bg-card" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="submit" disabled={form.formState.isSubmitting}>{form.formState.isSubmitting ? "Saving…" : "Save worker"}</Button>
        </>}>
        <WorkerFields control={form.control} />
        <SlotGrid slots={slots} value={slotsValue ?? []} onChange={(next) => form.setValue("slots", next, { shouldDirty: true })} />
        <FormError message={error} />
      </FormDialog>
    </Form>
  );
}
