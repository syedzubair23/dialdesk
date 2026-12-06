import Link from "next/link";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { dayDate } from "@/features/jobs/slip";
import { jobTimeLabel } from "@/features/jobs/time-label";
import type { Job } from "@/features/jobs/types";

type Props = { title: string; jobs: Job[]; slots: { id: number; label: string }[]; empty: string };

const STATUS: Record<Job["status"], string> = { backlog: "Backlog", assigned: "Assigned", done: "Done", cancelled: "Cancelled" };

/** One section of a worker's jobs: title, then a table or a one-line empty message. */
export function WorkerJobs({ title, jobs, slots, empty }: Props) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-base font-semibold tracking-tight">{title}</h2>
      {jobs.length === 0 ? <p className="text-muted-foreground">{empty}</p> : (
        <Card className="gap-0 overflow-hidden p-0">
          <Table>
            <TableHeader className="bg-muted">
              <TableRow><TableHead>Date</TableHead><TableHead>Time</TableHead><TableHead>Customer</TableHead><TableHead>Status</TableHead></TableRow>
            </TableHeader>
            <TableBody>
              {jobs.map((j) => (
                <TableRow key={j.id}>
                  <TableCell className="whitespace-nowrap">{dayDate(j.scheduled_date)}</TableCell>
                  <TableCell className="whitespace-nowrap tabular-nums">{jobTimeLabel(j, slots)}</TableCell>
                  <TableCell><Link href={`/leads/${j.lead_id}`} className="underline-offset-4 hover:underline">{j.lead_name ?? `Lead ${j.lead_id}`}</Link></TableCell>
                  <TableCell className="text-muted-foreground">{STATUS[j.status]}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </section>
  );
}
