"use client";
import FullCalendar, { type DateSelectInfo, type DayHeaderInfo, type DropInfo, type EventChangeInfo, type EventDisplayInfo, type EventInput } from "@fullcalendar/react";
import timeGridPlugin from "@fullcalendar/react/timegrid";
import interactionPlugin from "@fullcalendar/react/interaction";
import classicThemePlugin from "@fullcalendar/react/themes/classic";
import "@fullcalendar/react/skeleton.css";
import "@fullcalendar/react/themes/classic/theme.css";
import "./calendar.css";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { calendarOptions } from "./options";

type Counts = Record<string, { working: number; total: number; off: string[] }>;
type Props = {
  start: string; dayStart: string; dayEnd: string; nowIso: string; events: EventInput[];
  /** "3 of 5 working" per day; null hides the line (one worker filtered: their off blocks show instead). */
  counts: Counts | null;
  onOpen: (jobId: number) => void;
  /** Empty time clicked or dragged out. */
  onSelect?: (info: DateSelectInfo) => void;
  /** A job dragged to another time or resized; leaving it out snaps every drag back. */
  onEventChange?: (info: EventChangeInfo) => void;
  /** A backlog card dropped on the grid. */
  onDrop?: (info: DropInfo) => void;
};

function DayHeader({ text, count }: { text: string; count?: Counts[string] }) {
  const line = count && <span className="text-xs font-normal text-muted-foreground">{count.working} of {count.total} working</span>;
  return (
    <div className="flex flex-col items-center gap-0.5 font-medium">
      <span>{text}</span>
      {count && count.off.length > 0 ? (
        <Tooltip>
          <TooltipTrigger asChild><span tabIndex={0} className="rounded-sm focus-visible:outline-2 focus-visible:outline-ring">{line}</span></TooltipTrigger>
          <TooltipContent>Off: {count.off.join(", ")}</TooltipContent>
        </Tooltip>
      ) : line}
    </div>
  );
}

/** Wall-clock HH:MM (the grid runs in UTC with wall-clock times). */
const hm = (d: Date | null) => (d ? d.toISOString().slice(11, 16) : "");

/** Our chip text: 24-hour times on top, then the title; "Off" blocks show just their label. */
function EventChip({ event }: EventDisplayInfo) {
  if (event.display === "background") return <span className="p-1 text-xs">{event.title}</span>;
  return (
    <div className="flex min-w-0 flex-col overflow-hidden px-1 py-0.5 leading-tight">
      <span className="text-[0.6875rem] tabular-nums opacity-80">{hm(event.start)}–{hm(event.end)}</span>
      <span className="truncate">{event.title}</span>
    </div>
  );
}

const snapBack = ({ revert }: EventChangeInfo) => revert();

/** The week grid (Mon–Sun by time). Remounts per week so the shown week always matches the URL. */
export function WeekCalendar({ start, dayStart, dayEnd, nowIso, events, counts, onOpen, onSelect, onEventChange, onDrop }: Props) {
  return (
    <section aria-label="Week calendar" className="fc-scope min-w-0 flex-1">
      <FullCalendar
        key={start}
        plugins={[timeGridPlugin, interactionPlugin, classicThemePlugin]}
        {...calendarOptions({ dayStart, dayEnd, nowIso })}
        selectable={!!onSelect}
        initialDate={start}
        events={events}
        dayHeaderContent={(info: DayHeaderInfo) => <DayHeader text={info.text} count={counts?.[info.date.toISOString().slice(0, 10)]} />}
        eventContent={(info: EventDisplayInfo) => <EventChip {...info} />}
        eventClick={({ event }) => { const id = event.extendedProps.jobId; if (typeof id === "number") onOpen(id); }}
        select={onSelect}
        eventDrop={onEventChange ?? snapBack}
        eventResize={onEventChange ?? snapBack}
        drop={onDrop}
      />
    </section>
  );
}
