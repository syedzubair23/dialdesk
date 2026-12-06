import { addDays, localDate } from "@/lib/dates";
import { dayDate } from "@/features/jobs/slip";

/** "just now", "10 min ago", "3 h ago", "yesterday", then "Thu 26 Nov"; days are team-time-zone days. */
export function relativeTime(iso: string, now: Date): string {
  const then = new Date(iso);
  const minutes = Math.floor((now.getTime() - then.getTime()) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)} h ago`;
  const day = localDate(then);
  return day === addDays(localDate(now), -1) ? "yesterday" : dayDate(day);
}
