"use client";
import { formatSize } from "@/lib/format";
import config from "@config";

const SIZE_LABEL = config.size.label;
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Separator } from "@/components/ui/separator";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import { JobPayments } from "@/features/money/components/job-payments";
import { PriceField } from "@/features/money/components/price-field";
import type { Payment } from "@/features/money/queries";
import { PhoneText } from "@/features/privacy/components/phone-text";
import type { Slot } from "@/features/settings/queries";
import type { ScheduleWorker } from "@/features/workers/schedule-worker";
import type { JobEvent } from "../events";
import { endOf } from "@/lib/time";
import { shortDate } from "../slip";
import type { Job } from "../types";
import { JobStatusPill } from "./job-status-pill";
import { JobTimeline } from "./job-timeline";
import { UndoDoneButton } from "./undo-done-button";

type Props = { job: Job; events: JobEvent[]; workers: ScheduleWorker[]; slots: Slot[]; payments: Payment[]; today: string };

const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="flex justify-between gap-4"><dt className="text-muted-foreground">{label}</dt><dd className="text-right">{children}</dd></div>
);

/** Job details and history in a side sheet; open state lives in the URL (?job=ID) so it survives refresh. */
export function JobSheet({ job, events, workers, slots, payments, today }: Props) {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const close = () => {
    const next = new URLSearchParams(params.toString());
    next.delete("job");
    router.replace(next.size ? `${path}?${next}` : path);
  };
  const name = (id: number) => workers.find((w) => w.id === id)?.name ?? `Worker ${id}`;
  const context = { workers: new Map(workers.map((w) => [w.id, w.name])), slots: new Map(slots.map((s) => [s.id, s.label])) };
  const slot = slots.find((s) => s.id === job.slot_id);

  return (
    <Sheet open onOpenChange={(open) => !open && close()}>
      <SheetContent className="flex w-full flex-col gap-0 sm:max-w-md">
        <SheetHeader>
          <SheetTitle>{job.lead_name ?? `Lead ${job.lead_id}`}</SheetTitle>
          <SheetDescription><JobStatusPill status={job.status} /></SheetDescription>
        </SheetHeader>
        <ScrollArea className="flex min-h-0 flex-1 flex-col overflow-hidden" viewportProps={{ className: "min-h-0 flex-1" }}>
          <div className="flex flex-col gap-4 p-4 pt-0">
            <dl className="flex flex-col gap-2">
              <Row label="When">{shortDate(job.scheduled_date)}{job.start_time ? `, ${job.start_time}–${endOf(job.start_time, job.duration_minutes)}` : ""}</Row>
              {slot && <Row label="Time window">{slot.label} ({slot.start_time}–{slot.end_time})</Row>}
              <Row label="Lead worker">{job.lead_worker_id != null ? name(job.lead_worker_id) : "Not assigned"}</Row>
              <Row label="Helpers">{job.helper_ids.length > 0 ? job.helper_ids.map(name).join(", ") : "None"}</Row>
              {job.lead_phones[0] && <Row label="Phone"><PhoneText value={job.lead_phones[0]} /></Row>}
              {job.lead_address && <Row label="Address">{job.lead_address}</Row>}
              {job.lead_size != null && <Row label={SIZE_LABEL}>{formatSize(job.lead_size)}</Row>}
              <Row label="Price"><PriceField job={job} /></Row>
            </dl>
            {job.status === "done" && <UndoDoneButton job={job} />}
            <JobPayments job={job} payments={payments} workers={workers} today={today} />
            <Link href={`/leads/${job.lead_id}`} className="inline-flex min-h-10 items-center underline underline-offset-4 md:min-h-8">Open lead</Link>
            <Separator />
            <h3 className="text-base font-semibold tracking-tight">History</h3>
            <JobTimeline events={events} context={context} />
          </div>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
}
