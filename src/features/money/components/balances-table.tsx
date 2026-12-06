import Link from "next/link";
import { CircleCheck } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatMoney } from "@/lib/format";
import type { CustomerBalance } from "../queries";
import { BalancePill } from "./balance-pill";

/** Customers who owe money, biggest debt first, each linking to their lead page. */
export function BalancesTable({ rows }: { rows: CustomerBalance[] }) {
  if (rows.length === 0) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon"><CircleCheck /></EmptyMedia>
          <EmptyTitle>Nobody owes anything</EmptyTitle>
          <EmptyDescription>Customers show here when finished jobs cost more than they have paid.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }
  return (
    <Card className="gap-0 overflow-hidden p-0">
      <Table className="min-w-[34rem]">
        <TableHeader className="bg-muted">
          <TableRow>
            <TableHead>Customer</TableHead>
            <TableHead className="text-right">Charged</TableHead>
            <TableHead className="text-right">Paid</TableHead>
            <TableHead className="text-right">Balance</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => (
            <TableRow key={r.leadId}>
              <TableCell className="font-medium">
                <Link href={`/leads/${r.leadId}`} className="underline-offset-4 hover:underline">{r.name || `Lead ${r.leadId}`}</Link>
              </TableCell>
              <TableCell className="text-right tabular-nums">{formatMoney(r.charged)}</TableCell>
              <TableCell className="text-right tabular-nums">{formatMoney(r.paid)}</TableCell>
              <TableCell className="text-right tabular-nums">
                <span className="inline-flex items-center justify-end gap-2"><BalancePill balance={r.balance} />{formatMoney(Math.abs(r.balance))}</span>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}
