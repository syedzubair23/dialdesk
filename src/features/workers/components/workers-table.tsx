import { REGION_LABEL, REGIONS_LABEL } from "@/lib/regions";
import { inline, SERVICES } from "@/lib/labels";
import Link from "next/link";
import { HardHat } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PhoneText } from "@/features/privacy/components/phone-text";
import { formatWorks } from "../format";
import type { Worker } from "../queries";
import { WorkerStatus } from "./worker-status";

type Props = { workers: Worker[]; slots: { id: number; label: string }[]; filtered?: boolean };

export function WorkersTable({ workers, slots, filtered }: Props) {
  if (workers.length === 0) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon"><HardHat /></EmptyMedia>
          <EmptyTitle>{filtered ? `No workers in this ${inline(REGION_LABEL)}` : "No workers yet"}</EmptyTitle>
          <EmptyDescription>{filtered ? `Pick All ${inline(REGIONS_LABEL)} to see everyone.` : `Add the people who do the ${SERVICES} so jobs can be assigned to them.`}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }
  return (
    <Card className="gap-0 overflow-hidden p-0">
      <Table>
        <TableHeader className="bg-muted">
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead className="hidden sm:table-cell">Phone</TableHead>
            <TableHead className="hidden md:table-cell">Area</TableHead>
            <TableHead className="hidden md:table-cell">{REGION_LABEL}</TableHead>
            <TableHead className="hidden sm:table-cell">Works</TableHead>
            <TableHead>Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {workers.map((w) => (
            <TableRow key={w.id}>
              <TableCell className="font-medium">
                <Link href={`/admin/workers/${w.id}`} className="underline-offset-4 hover:underline">{w.name}</Link>
              </TableCell>
              <TableCell className="hidden sm:table-cell"><PhoneText value={w.phone} /></TableCell>
              <TableCell className="hidden text-muted-foreground md:table-cell">{w.area ?? "—"}</TableCell>
              <TableCell className="hidden text-muted-foreground md:table-cell">{w.region ?? "—"}</TableCell>
              <TableCell className="hidden text-muted-foreground sm:table-cell">{formatWorks(w.slots, slots)}</TableCell>
              <TableCell><WorkerStatus active={w.active} /></TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}
