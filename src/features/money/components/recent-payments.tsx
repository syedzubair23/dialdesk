import Link from "next/link";
import { ReceiptText, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { shortDate } from "@/features/jobs/slip";
import { formatMoney } from "@/lib/format";
import { METHOD_LABELS } from "../form-schemas";
import type { Payment } from "../queries";

/** The latest payments across all customers; a negative amount is a correction. Receipt photos open in a new tab. */
export function RecentPayments({ payments }: { payments: Payment[] }) {
  if (payments.length === 0) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon"><Wallet /></EmptyMedia>
          <EmptyTitle>No payments yet</EmptyTitle>
          <EmptyDescription>Payments recorded on jobs or customers show here.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }
  return (
    <Card className="gap-0 overflow-hidden p-0">
      <Table className="min-w-[44rem]">
        <TableHeader className="bg-muted">
          <TableRow>
            <TableHead>Date</TableHead>
            <TableHead>Customer</TableHead>
            <TableHead className="text-right">Amount</TableHead>
            <TableHead>Method</TableHead>
            <TableHead>Collected by</TableHead>
            <TableHead>Note</TableHead>
            <TableHead><span className="sr-only">Receipt</span></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {payments.map((p) => (
            <TableRow key={p.id}>
              <TableCell className="whitespace-nowrap">{shortDate(p.receivedDate)}</TableCell>
              <TableCell className="font-medium">
                <Link href={`/leads/${p.leadId}`} className="underline-offset-4 hover:underline">{p.leadName || `Lead ${p.leadId}`}</Link>
              </TableCell>
              <TableCell className="text-right tabular-nums">{formatMoney(p.amount)}</TableCell>
              <TableCell>{METHOD_LABELS[p.method]}</TableCell>
              <TableCell>{p.workerName ?? "Office"}</TableCell>
              <TableCell className="max-w-64 truncate text-muted-foreground">{p.note ?? "—"}</TableCell>
              <TableCell className="w-0 py-0">
                {p.hasReceipt && (
                  <Button asChild variant="ghost" size="icon">
                    <a href={`/api/receipts/${p.id}`} target="_blank" rel="noopener noreferrer" aria-label="Receipt (opens in a new tab)"><ReceiptText /></a>
                  </Button>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}
