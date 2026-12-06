import { SERVICE, Service } from "@/lib/labels";
import { Badge } from "@/components/ui/badge";
import { statusStyle, type PillStatus } from "@/lib/lead-status";
import type { FollowUpReason } from "../types";

// Tint pairs borrowed from the status pills: call back = Contacted, service due = Recurring, confirm service = Interested.
const REASONS: Record<FollowUpReason, { label: string; pair: PillStatus }> = {
  call_back: { label: "Call back", pair: "contacted" },
  service_due: { label: `${Service} due`, pair: "recurring" },
  confirm_service: { label: `Confirm ${SERVICE}`, pair: "interested" },
};

export function ReasonBadge({ reason }: { reason: FollowUpReason }) {
  const { label, pair } = REASONS[reason];
  const { bg, fg } = statusStyle(pair);
  return <Badge variant="outline" style={{ backgroundColor: bg, color: fg, borderColor: `${fg}33` }}>{label}</Badge>;
}
