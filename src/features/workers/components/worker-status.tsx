import { Badge } from "@/components/ui/badge";
import { statusStyle } from "@/lib/lead-status";

/** Active uses the New pair, Inactive the Not-interested pair; always a labelled pill. */
export function WorkerStatus({ active }: { active: boolean }) {
  const { bg, fg } = statusStyle(active ? "new" : "not_interested");
  return (
    <Badge variant="outline" style={{ backgroundColor: bg, color: fg, borderColor: `${fg}33` }}>
      {active ? "Active" : "Inactive"}
    </Badge>
  );
}
