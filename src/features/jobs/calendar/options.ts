import type { CalendarOptions } from "@fullcalendar/react";
import { addDays, localDate } from "@/lib/dates";
import { localNowHHMM } from "@/lib/time";
import { dayDate, shortDate } from "../slip";

/** FullCalendar hands formatters a wall-clock marker (a Date whose UTC fields are the shown time). */
type Marker = { date: { marker: Date } };
const wall = (info: Marker) => info.date.marker.toISOString();

/** Team-time-zone "now" as a zone-less ISO string, so the now line and past shading ignore the browser's clock zone. */
export const localNowIso = (now: Date): string => `${localDate(now)}T${localNowHHMM(now)}:00`;

/** "30 Nov – 6 Dec 2026", "7 – 13 Dec 2026", "28 Dec 2026 – 3 Jan 2027". */
export function weekTitle(start: string): string {
  const end = addDays(start, 6);
  const [sy, sm] = start.split("-");
  const [ey, em] = end.split("-");
  const from = sy !== ey ? `${shortDate(start)} ${sy}` : sm !== em ? shortDate(start) : String(Number(start.slice(8)));
  return `${from} – ${shortDate(end)} ${ey}`;
}

/**
 * The week grid. Times are wall-clock strings read in UTC, so nothing shifts with the browser's zone.
 * v7 names: slotLabelFormat is `slotHeaderFormat`.
 */
export function calendarOptions(s: { dayStart: string; dayEnd: string; nowIso: string }): CalendarOptions {
  return {
    initialView: "timeGridWeek", firstDay: 1, allDaySlot: false,
    slotMinTime: s.dayStart, slotMaxTime: s.dayEnd, slotDuration: "00:30", snapDuration: "00:15",
    selectable: true, editable: true, droppable: true,
    nowIndicator: true, now: s.nowIso, timeZone: "UTC", headerToolbar: false, eventMinHeight: 24, height: "auto",
    dayHeaderFormat: (info: Marker) => dayDate(wall(info).slice(0, 10)),
    slotHeaderFormat: (info: Marker) => wall(info).slice(11, 16),
    // v7 has no built-in day classes; this one is ours, for the muted past-day shading in calendar.css.
    dayLaneClass: (info: { isPast: boolean }) => (info.isPast ? "fc-day-past" : ""),
  };
}
