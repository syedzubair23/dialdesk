import { TIME_ZONE } from "./zone";

/** Wall-clock helpers (team time zone): times are `HH:MM` strings, jobs are half-open `[start, start + duration)`. */

export const toMinutes = (hhmm: string): number => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

export const fromMinutes = (m: number): string => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

export const isQuarter = (hhmm: string): boolean => /^([01]\d|2[0-3]):[0-5]\d$/.test(hhmm) && toMinutes(hhmm) % 15 === 0;

export const endOf = (start: string, duration: number): string => fromMinutes(toMinutes(start) + duration);

/** Back-to-back jobs (one ends when the next starts) do not overlap. */
export const overlaps = (aStart: string, aDur: number, bStart: string, bDur: number): boolean =>
  toMinutes(aStart) < toMinutes(bStart) + bDur && toMinutes(bStart) < toMinutes(aStart) + aDur;

export const QUARTER_HOURS: string[] = Array.from({ length: 96 }, (_, i) => fromMinutes(i * 15));

export const durationLabel = (m: number): string => {
  const h = Math.floor(m / 60);
  const rest = m % 60;
  if (!h) return `${rest} min`;
  return rest ? `${h} h ${rest} min` : `${h} h`;
};

export const DURATIONS: { value: number; label: string }[] = [30, 45, 60, 75, 90, 120, 150, 180, 240, 300, 360, 480]
  .map((value) => ({ value, label: durationLabel(value) }));

/** The current wall-clock time in the team's zone, whatever the browser's clock zone. */
export const localNowHHMM = (now: Date): string =>
  new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(now);
