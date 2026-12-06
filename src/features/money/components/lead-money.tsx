"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/format";
import { OFFICE } from "../form-schemas";
import type { CustomerBalance, Payment } from "../queries";
import { BalancePill } from "./balance-pill";
import { PaymentDialog } from "./payment-dialog";
import { PaymentList } from "./payment-list";

type Props = {
  balance: CustomerBalance; leadId: number; isAdmin: boolean;
  payments: Payment[]; workers: { id: number; name: string }[]; today: string;
};

/** Charged, paid and balance for a customer. Admins also see every payment and can record another. */
export function LeadMoney({ balance, leadId, isAdmin, payments, workers, today }: Props) {
  const [open, setOpen] = useState(false);
  const collectors = [{ value: OFFICE, label: "Office" }, ...workers.map((w) => ({ value: String(w.id), label: w.name }))];
  const owing = Math.max(0, balance.balance);
  return (
    <section className="flex flex-col gap-2 border-t pt-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex flex-wrap items-center gap-x-4 gap-y-1 tabular-nums">
          <span>Charged <span className="font-medium">{formatMoney(balance.charged)}</span></span>
          <span>Paid <span className="font-medium">{formatMoney(balance.paid)}</span></span>
          <span className="flex items-center gap-2">Balance <span className="font-medium">{formatMoney(balance.balance)}</span><BalancePill balance={balance.balance} /></span>
        </p>
        {isAdmin && <Button type="button" variant="outline" className="bg-card" onClick={() => setOpen(true)}>Record payment</Button>}
      </div>
      {isAdmin && <PaymentList payments={payments} />}
      {isAdmin && open && <PaymentDialog leadId={leadId} jobId={null} collectors={collectors} today={today} open onOpenChange={setOpen}
        defaults={{ amount: owing > 0 ? String(owing) : "", method: "", collectedBy: OFFICE, receivedDate: today }} />}
    </section>
  );
}
