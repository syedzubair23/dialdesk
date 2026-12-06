import config from "@config";

/**
 * The team's time zone (dialdesk.config.ts `timeZone`). Every "today", follow-up time and schedule day is a wall-clock
 * value in this zone, whatever zone the server or the browser runs in. Daylight saving is handled through Intl.
 */
export const TIME_ZONE = config.timeZone;

const parts = new Intl.DateTimeFormat("en-US", {
  timeZone: TIME_ZONE, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", second: "2-digit",
});

/** How far the zone's wall clock is ahead of UTC at an instant, in ms (negative west of Greenwich). */
export function zoneOffsetMs(at: Date): number {
  const p = Object.fromEntries(parts.formatToParts(at).map((x) => [x.type, x.value]));
  const wall = Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour), Number(p.minute), Number(p.second));
  return wall - Math.floor(at.getTime() / 1000) * 1000;
}

/** The instant as a "wall clock" Date: its UTC fields read as the zone's local date and time. */
export const toWall = (at: Date): Date => new Date(at.getTime() + zoneOffsetMs(at));

/** Wall-clock date + time in the zone → the real instant. Twice-through settles the offset across a DST change. */
export function fromWall(date: string, time: string): Date {
  const guess = new Date(`${date}T${time}Z`).getTime();
  const first = guess - zoneOffsetMs(new Date(guess));
  return new Date(guess - zoneOffsetMs(new Date(first)));
}

/**
 * SQLite date modifier that turns a stored UTC timestamp into the zone's wall clock, e.g. "+300 minutes".
 * It uses the offset at `now`, so for zones with daylight saving a day bucket just across a DST change can be an hour off.
 */
export function sqlZoneModifier(now: Date): string {
  const minutes = Math.round(zoneOffsetMs(now) / 60_000);
  return `${minutes >= 0 ? "+" : "-"}${Math.abs(minutes)} minutes`;
}
