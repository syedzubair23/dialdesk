import { fromWall, toWall } from "./zone";

/** Calendar date (YYYY-MM-DD) in the team's time zone for an instant. */
export function localDate(now: Date): string {
  return toWall(now).toISOString().slice(0, 10);
}

export function tomorrowAt11Local(now: Date): Date {
  return fromWall(addDays(localDate(now), 1), "11:00:00");
}

export function endOfTodayLocal(now: Date): Date {
  return fromWall(localDate(now), "23:59:59.999");
}

export function startOfTodayLocal(now: Date): Date {
  return fromWall(localDate(now), "00:00:00");
}

/** A `<input type="datetime-local">` value means wall-clock time in the team's zone. */
export function localInputToIso(value: string): string {
  return fromWall(value.slice(0, 10), `${value.slice(11, 16)}:00`).toISOString();
}

/** UTC instant → value for a datetime-local input, in the team's zone. */
export function isoToLocalInput(iso: Date): string {
  return toWall(iso).toISOString().slice(0, 16);
}

const SLACK_MS = 5 * 60 * 1000;

/** Validate a datetime-local value (team time zone): it must exist and not be in the past. */
export function checkFollowUp(value: string, now: Date): { ok: true; iso: string } | { ok: false; error: string } {
  const m = value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);
  const [y, mo, d, h, mi] = m ? m.slice(1).map(Number) : [];
  const probe = m ? new Date(Date.UTC(y, mo - 1, d, h, mi)) : null;
  const real = probe && probe.getUTCFullYear() === y && probe.getUTCMonth() === mo - 1 && probe.getUTCDate() === d
    && probe.getUTCHours() === h && probe.getUTCMinutes() === mi;
  if (!real) return { ok: false, error: "That date does not exist" };
  const iso = localInputToIso(value);
  if (new Date(iso).getTime() < now.getTime() - SLACK_MS) return { ok: false, error: "Pick a time in the future" };
  return { ok: true, iso };
}

const DAY_MS = 24 * 60 * 60 * 1000;
const DATE_SHAPE = /^\d{4}-\d{2}-\d{2}$/;

/** Parse a YYYY-MM-DD string as midnight UTC. Only UTC getters/setters are used on the result. */
function utcMidnight(date: string): Date {
  return new Date(`${date}T00:00:00Z`);
}

/** True when the value is exactly YYYY-MM-DD and names a real calendar day. */
export function isRealDate(value: string): boolean {
  if (!DATE_SHAPE.test(value)) return false;
  const probe = utcMidnight(value);
  return !Number.isNaN(probe.getTime()) && probe.toISOString().slice(0, 10) === value;
}

/** Add n calendar days (negative allowed) to a YYYY-MM-DD date. */
export function addDays(date: string, n: number): string {
  const next = utcMidnight(date);
  next.setUTCDate(next.getUTCDate() + n);
  return next.toISOString().slice(0, 10);
}

/** Day of week for a YYYY-MM-DD date: 0 = Sunday ... 6 = Saturday. */
export function weekdayOf(date: string): number {
  return utcMidnight(date).getUTCDay();
}

/** The Monday on or before a YYYY-MM-DD date. */
export function weekStart(date: string): string {
  const sinceMonday = (weekdayOf(date) + 6) % 7;
  return addDays(date, -sinceMonday);
}

/** Whole calendar days from a to b (b - a); negative when b is earlier. */
export function daysBetween(a: string, b: string): number {
  return Math.round((utcMidnight(b).getTime() - utcMidnight(a).getTime()) / DAY_MS);
}
