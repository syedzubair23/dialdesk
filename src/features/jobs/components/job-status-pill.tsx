import { Badge } from "@/components/ui/badge";
import { statusStyle } from "@/lib/lead-status";
import { jobStatusStyle } from "../job-status";
import type { Job } from "../types";

const tint = (bg: string, fg: string) => ({ backgroundColor: bg, color: fg, borderColor: `${fg}33` });

export function JobStatusPill({ status }: { status: Job["status"] }) {
  const { label, bg, fg } = jobStatusStyle(status);
  return <Badge variant="outline" style={tint(bg, fg)}>{label}</Badge>;
}

/** "Needs 1 more helper" for an assigned job with fewer helpers than it needs; renders nothing otherwise. */
export function HelperBadge({ job }: { job: Job }) {
  const missing = job.helpers_needed - job.helper_ids.length;
  if (job.status !== "assigned" || missing <= 0) return null;
  const { bg, fg } = statusStyle("interested");
  return <Badge variant="outline" style={tint(bg, fg)}>Needs {missing} more helper{missing === 1 ? "" : "s"}</Badge>;
}
