"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { collectorsFor, defaultCollector } from "../collectors";
import type { Payment } from "../queries";
import { paymentState } from "../rules";
import { PaymentDialog } from "./payment-dialog";
import { PaymentList } from "./payment-list";
import { PaymentStatePill } from "./payment-state-pill";

type Job = { id: number; lead_id: number; status: string; price: number | null; paid?: number; lead_worker_id: number | null; helper_ids: number[] };
type Props = { job: Job; payments: Payment[]; workers: { id: number; name: string }[]; today: string };

/** The job sheet's money section: state pill, payments, and the button that records another. */
export function JobPayments({ job, payments, workers, today }: Props) {
  const [open, setOpen] = useState(false);
  const collectors = collectorsFor(job, workers);
  const owing = job.price != null ? job.price - (job.paid ?? 0) : 0;
  const defaults = { amount: owing > 0 ? String(owing) : "", method: "", collectedBy: defaultCollector(collectors), receivedDate: today };
  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-base font-semibold tracking-tight">Payments</h3>
        <PaymentStatePill state={paymentState(job.price, job.paid ?? 0)} />
      </div>
      <PaymentList payments={payments} />
      <Button type="button" variant="outline" className="self-start bg-card" onClick={() => setOpen(true)}>Record payment</Button>
      {open && <PaymentDialog leadId={job.lead_id} jobId={job.id} collectors={collectors} defaults={defaults} today={today}
        cancelled={job.status === "cancelled"} open onOpenChange={setOpen} />}
    </section>
  );
}
