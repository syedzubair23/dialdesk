import { endOf } from "@/lib/time";
import type { Job } from "./types";

/** "09:00–10:30" for a timed job; an untimed one shows its window's name, or "No time yet". */
export function jobTimeLabel(job: Pick<Job, "start_time" | "duration_minutes" | "slot_id">, slots: { id: number; label: string }[]): string {
  if (job.start_time) return `${job.start_time}–${endOf(job.start_time, job.duration_minutes)}`;
  return slots.find((s) => s.id === job.slot_id)?.label ?? "No time yet";
}
