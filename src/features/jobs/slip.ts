import { Service } from "@/lib/labels";
import { formatSize } from "@/lib/format";
import config from "@config";
import { weekdayOf } from "@/lib/dates";
import { whatsappHref } from "@/lib/phones";
import { endOf } from "@/lib/time";
import type { Slot } from "@/features/settings/queries";
import type { Job } from "./types";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2026-12-02" → "2 Dec". Reads the date string directly, no time zone conversion. */
export function shortDate(ymd: string): string {
  const [, month, day] = ymd.split("-");
  return `${Number(day)} ${MONTHS[Number(month) - 1]}`;
}

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** "2026-12-02" → "Wed 2 Dec", the app's date style for job lists. */
export function dayDate(ymd: string): string {
  return `${DAYS[weekdayOf(ymd)]} ${shortDate(ymd)}`;
}

const present = (value: string | null | undefined): value is string => value != null && value.trim() !== "";

/** WhatsApp link that sends a worker the job details; null when the worker has no mobile number. */
export function jobSlipHref(job: Job, worker: { phone: string }, slot: Slot | null): string | null {
  const base = whatsappHref(worker.phone);
  if (base == null) return null;

  // A timed job gives the worker its exact time; only an untimed one falls back to its window.
  const when = job.start_time
    ? `${Service} job: ${dayDate(job.scheduled_date)}, ${job.start_time}-${endOf(job.start_time, job.duration_minutes)}`
    : slot ? `${Service} job: ${shortDate(job.scheduled_date)} ${slot.label} (${slot.start_time}-${slot.end_time})`
    : `${Service} job: ${shortDate(job.scheduled_date)}`;
  const phone = job.lead_phones[0];
  const address = job.lead_address;

  const lines = [
    when,
    present(job.lead_name) ? `Customer: ${job.lead_name}` : null,
    present(phone) ? `Phone: ${phone}` : null,
    present(address) ? `Address: ${address}` : null,
    job.lead_size != null ? `${config.size.label}: ${formatSize(job.lead_size)}` : null,
    present(address) ? `Map: https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}` : null,
  ];

  const text = lines.filter((line): line is string => line !== null).join("\n");
  return `${base}?text=${encodeURIComponent(text)}`;
}
