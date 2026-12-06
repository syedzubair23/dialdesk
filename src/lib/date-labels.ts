import { isRealDate, weekdayOf } from "./dates";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "Tue 2 Dec 2026" for a YYYY-MM-DD string (no time zone involved). */
export function pickerDate(ymd: string): string {
  if (!isRealDate(ymd)) return "";
  const [y, m, d] = ymd.split("-").map(Number);
  return `${DAYS[weekdayOf(ymd)]} ${d} ${MONTHS[m - 1]} ${y}`;
}

/** A YYYY-MM-DD string as a local-midnight Date for the calendar (the calendar works in local days). */
export function ymdToLocal(ymd: string): Date {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function localToYmd(date: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
}

/** Times of day in 15-minute steps: "00:00" ... "23:45". */
export const QUARTER_HOURS = Array.from({ length: 96 }, (_, i) =>
  `${String(Math.floor(i / 4)).padStart(2, "0")}:${String((i % 4) * 15).padStart(2, "0")}`);

/** "13:15" as "1:15 pm". */
export function clockLabel(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
}
