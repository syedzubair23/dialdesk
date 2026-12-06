"use client";
import { REGION_LABEL, REGIONS_LABEL } from "@/lib/regions";
import { formatSize } from "@/lib/format";
import { inline } from "@/lib/labels";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Draggable } from "@fullcalendar/react/interaction";
import { GripVertical, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { REGIONS } from "@/lib/regions";
import { shortDate } from "../slip";
import type { Job } from "../types";

const ALL = "all";
const nameOf = (j: Job) => j.lead_name ?? `Lead ${j.lead_id}`;

/** Every backlog job, overdue (oldest date) first, narrowed by a customer/area search and a region. */
export function filterBacklog(jobs: Job[], query: string, region: string | null): Job[] {
  const q = query.trim().toLowerCase();
  return jobs
    .filter((j) => (!region || j.lead_region === region) && (!q || nameOf(j).toLowerCase().includes(q) || (j.lead_address ?? "").toLowerCase().includes(q)))
    .sort((a, b) => a.scheduled_date.localeCompare(b.scheduled_date) || a.id - b.id);
}

type Props = { jobs: Job[]; today: string; hrefOf: (jobId: number) => string; onAssign: (jobId: number) => void };

/** Left of the calendar: backlog cards to drag onto a time (or Assign without dragging). Collapses to a button. */
export function BacklogPanel({ jobs, today, hrefOf, onAssign }: Props) {
  const [open, setOpen] = useState(true);
  const [query, setQuery] = useState("");
  const [region, setRegion] = useState<string | null>(null);
  const list = useRef<HTMLUListElement>(null);
  const shown = filterBacklog(jobs, query, region);

  useEffect(() => {
    if (!open || !list.current) return;
    const drag = new Draggable(list.current, {
      itemSelector: "[data-job-id]",
      eventData: (el: HTMLElement) => ({ title: el.dataset.title, duration: { minutes: Number(el.dataset.duration) }, create: false }),
    });
    return () => drag.destroy();
  }, [open]);

  if (!open) {
    return (
      <Button variant="outline" className="self-start bg-card" onClick={() => setOpen(true)} aria-label={`Show backlog (${jobs.length})`}>
        <PanelLeftOpen /> Backlog ({jobs.length})
      </Button>
    );
  }
  return (
    <Card size="sm" className="w-72 shrink-0 self-start">
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle>Backlog ({jobs.length})</CardTitle>
        <Button variant="ghost" size="icon" onClick={() => setOpen(false)} aria-label="Hide backlog"><PanelLeftClose /></Button>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Customer or area" aria-label="Search backlog" />
        <Select value={region ?? ALL} onValueChange={(v) => setRegion(v === ALL ? null : v)}>
          <SelectTrigger aria-label={`Backlog ${inline(REGION_LABEL)}`} className="w-full"><SelectValue /></SelectTrigger>
          <SelectContent position="popper">
            <SelectItem value={ALL}>{`All ${inline(REGIONS_LABEL)}`}</SelectItem>
            {REGIONS.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground">Drag a job onto a time to assign it.</p>
        <ScrollArea viewportProps={{ className: "max-h-[60dvh]" }}>
          <ul ref={list} className="flex flex-col gap-1.5" aria-label="Backlog jobs">
            {shown.length === 0 && <li className="py-4 text-center text-muted-foreground">{jobs.length ? "No backlog jobs match" : "Nothing waiting"}</li>}
            {shown.map((j) => (
              <li key={j.id} data-job-id={j.id} data-duration={j.duration_minutes} data-title={nameOf(j)}
                className="flex cursor-grab items-start gap-1.5 rounded-md border bg-card p-2 active:cursor-grabbing">
                <GripVertical aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <Link href={hrefOf(j.id)} className="truncate font-medium underline-offset-2 hover:underline">{nameOf(j)}</Link>
                  <span className="truncate text-xs text-muted-foreground">
                    <span className={j.scheduled_date < today ? "font-medium text-destructive" : undefined}>
                      {j.scheduled_date < today ? `Overdue · ${shortDate(j.scheduled_date)}` : shortDate(j.scheduled_date)}
                    </span>
                    {j.lead_size != null && ` · ${formatSize(j.lead_size)}`}{j.lead_region && ` · ${j.lead_region}`}
                  </span>
                </div>
                <Button variant="outline" size="sm" className="bg-card" aria-label={`Assign ${nameOf(j)}`} onClick={() => onAssign(j.id)}>Assign</Button>
              </li>
            ))}
          </ul>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
