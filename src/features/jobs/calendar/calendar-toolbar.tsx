"use client";
import { REGION_LABEL, REGIONS_LABEL } from "@/lib/regions";
import { inline } from "@/lib/labels";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { addDays } from "@/lib/dates";
import { REGIONS } from "@/lib/regions";
import { ScheduleTabs } from "../components/schedule-tabs";
import { scheduleHref, weekFilters } from "./filters";
import { weekTitle } from "./options";
import { WorkerFilter } from "./worker-filter";

const ALL = "all";
type Props = { start: string; today: string; workers: { id: number; name: string }[]; onNewJob?: () => void };

/** Today · ‹ › · week title · Day/Week · workers · region · New job. Filters live in the URL (?workers=1,2&region=North). */
export function CalendarToolbar({ start, today, workers, onNewJob }: Props) {
  const router = useRouter();
  const params = useSearchParams();
  const { workers: selected, region } = weekFilters(params);
  const go = (date: string) => scheduleHref(params, { date, job: null });
  const filter = (changes: Record<string, string | null>) => router.replace(scheduleHref(params, changes), { scroll: false });

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button asChild variant="outline" className="bg-card"><Link href={go(today)}>Today</Link></Button>
      <Button asChild variant="outline" size="icon" className="bg-card"><Link href={go(addDays(start, -7))} aria-label="Previous week"><ChevronLeft /></Link></Button>
      <Button asChild variant="outline" size="icon" className="bg-card"><Link href={go(addDays(start, 7))} aria-label="Next week"><ChevronRight /></Link></Button>
      <h2 className="px-1 text-base font-semibold tabular-nums">{weekTitle(start)}</h2>
      <div className="ml-auto flex flex-wrap items-center gap-2">
        <ScheduleTabs view="week" date={start} />
        <WorkerFilter workers={workers} selected={selected} onChange={(ids) => filter({ workers: ids.length ? ids.join(",") : null })} />
        <Select value={region ?? ALL} onValueChange={(v) => filter({ region: v === ALL ? null : v })}>
          <SelectTrigger aria-label={REGION_LABEL} className="w-36 bg-card"><SelectValue /></SelectTrigger>
          <SelectContent position="popper">
            <SelectItem value={ALL}>{`All ${inline(REGIONS_LABEL)}`}</SelectItem>
            {REGIONS.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}
          </SelectContent>
        </Select>
        <Button onClick={onNewJob} disabled={!onNewJob}><Plus /> New job</Button>
      </div>
    </div>
  );
}
