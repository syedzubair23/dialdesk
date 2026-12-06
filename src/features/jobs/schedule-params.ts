import { isRealDate } from "@/lib/dates";

export type ScheduleParams = { date: string; view: "day" | "week"; jobId: number | null };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** The one place the schedule page reads its URL: bad dates fall back to today, bad job ids to none. */
export function parseScheduleParams(search: Record<string, string | string[] | undefined>, today: string): ScheduleParams {
  const date = first(search.date);
  const job = Number(first(search.job));
  return {
    date: date && isRealDate(date) ? date : today,
    view: first(search.view) === "week" ? "week" : "day",
    jobId: Number.isInteger(job) && job > 0 ? job : null,
  };
}
