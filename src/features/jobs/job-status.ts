import { statusStyle } from "@/lib/lead-status";
import type { JobStatus } from "./types";

// Job statuses reuse the lead status pairs: backlog = New, assigned = Contacted,
// done = Booked/completed, cancelled = Not interested.
const PAIR = { backlog: "new", assigned: "contacted", done: "booked", cancelled: "not_interested" } as const;
const LABEL: Record<JobStatus, string> = { backlog: "Backlog", assigned: "Assigned", done: "Done", cancelled: "Cancelled" };

export function jobStatusStyle(status: JobStatus) {
  const { bg, fg } = statusStyle(PAIR[status]);
  return { label: LABEL[status], bg, fg };
}
