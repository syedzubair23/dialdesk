import config from "@config";
import { toWall } from "./zone";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2024-03-02" → "Mar 2024"; anything unparseable → null. */
export function monthYear(iso: string | null): string | null {
  const m = iso?.match(/^(\d{4})-(\d{2})/);
  return m ? `${MONTHS[Number(m[2]) - 1]} ${m[1]}` : null;
}

/** A number with the configured size unit: "45 kW", or just "45" when there is no unit. */
export const withUnit = (n: number): string => (config.size.unit ? `${n} ${config.size.unit}` : String(n));

export function formatSize(size: number | null): string | null {
  return size == null ? null : withUnit(Number(size.toFixed(2)));
}

/** "Today 11:00", "Overdue since 27 Nov", "3 Dec 11:00" — all in the team's time zone. */
export function dueLabel(iso: string, now: Date): { text: string; overdue: boolean } {
  const due = toWall(new Date(iso)).toISOString();
  const today = toWall(now).toISOString().slice(0, 10);
  const day = due.slice(0, 10);
  const time = due.slice(11, 16);
  const short = `${Number(day.slice(8, 10))} ${MONTHS[Number(day.slice(5, 7)) - 1]}`;
  if (day === today) return { text: `Today ${time}`, overdue: false };
  if (day < today) return { text: `Overdue since ${short}`, overdue: true };
  return { text: `${short} ${time}`, overdue: false };
}

const amount = new Intl.NumberFormat(config.locale, { maximumFractionDigits: 0 });

/** Whole money units with the configured prefix: "$ 2,500", "Rs 2,500". */
export function formatMoney(n: number): string {
  return `${n < 0 ? "-" : ""}${config.currency.prefix} ${amount.format(Math.abs(n))}`;
}
