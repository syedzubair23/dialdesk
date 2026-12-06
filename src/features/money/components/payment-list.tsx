import { ReceiptText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { shortDate } from "@/features/jobs/slip";
import { formatMoney } from "@/lib/format";
import { METHOD_LABELS } from "../form-schemas";
import type { Payment } from "../queries";

/** A job's payments, newest first: date, amount, method, who collected it, note, receipt photo. Admin pages only. */
export function PaymentList({ payments }: { payments: Payment[] }) {
  if (payments.length === 0) return <p className="text-muted-foreground">No payments yet.</p>;
  return (
    <ul className="flex flex-col gap-2">
      {payments.map((p) => (
        <li key={p.id} className="flex flex-col gap-0.5 rounded-lg border bg-card p-2">
          <p className="flex justify-between gap-4">
            <span className="font-medium">{formatMoney(p.amount)}</span>
            <span className="text-muted-foreground">{shortDate(p.receivedDate)}</span>
          </p>
          <p className="text-muted-foreground">{METHOD_LABELS[p.method]} · {p.workerName ?? "Office"}</p>
          {p.note && <p>{p.note}</p>}
          {p.hasReceipt && (
            <Button asChild variant="link" className="self-start px-0">
              <a href={`/api/receipts/${p.id}`} target="_blank" rel="noopener noreferrer"><ReceiptText aria-hidden /> Receipt<span className="sr-only"> (opens in a new tab)</span></a>
            </Button>
          )}
        </li>
      ))}
    </ul>
  );
}
