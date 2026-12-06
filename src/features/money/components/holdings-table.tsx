import Link from "next/link";
import { HardHat } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatMoney } from "@/lib/format";
import type { WorkerHolding } from "../queries";
import { HandoverButton } from "./handover-button";

/** What each worker has collected, handed over and still holds, with the hand-over action. */
export function HoldingsTable({ rows, today }: { rows: WorkerHolding[]; today: string }) {
  if (rows.length === 0) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon"><HardHat /></EmptyMedia>
          <EmptyTitle>No workers yet</EmptyTitle>
          <EmptyDescription>Add workers and record payments to see who holds cash.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }
  return (
    <Card className="gap-0 overflow-hidden p-0">
      <Table className="min-w-[34rem]">
        <TableHeader className="bg-muted">
          <TableRow>
            <TableHead>Worker</TableHead>
            <TableHead className="text-right">Collected</TableHead>
            <TableHead className="text-right">Handed over</TableHead>
            <TableHead className="text-right">Holding</TableHead>
            <TableHead><span className="sr-only">Action</span></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => (
            <TableRow key={r.workerId}>
              <TableCell className="font-medium">
                <Link href={`/admin/workers/${r.workerId}`} className="underline-offset-4 hover:underline">{r.name}</Link>
              </TableCell>
              <TableCell className="text-right tabular-nums">{formatMoney(r.collected)}</TableCell>
              <TableCell className="text-right tabular-nums">{formatMoney(r.handedOver)}</TableCell>
              <TableCell className="text-right font-medium tabular-nums">{formatMoney(r.holding)}</TableCell>
              <TableCell className="text-right"><HandoverButton workerId={r.workerId} workerName={r.name} today={today} /></TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}
