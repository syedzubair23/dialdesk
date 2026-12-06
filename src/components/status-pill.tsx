import { Badge } from "@/components/ui/badge";
import { statusStyle, type PillStatus } from "@/lib/lead-status";

/** Status is always a labelled pill: shadcn Badge with the ui-context tint, text and border pair. */
export function StatusPill({ status }: { status: PillStatus }) {
  const { label, bg, fg } = statusStyle(status);
  return (
    <Badge variant="outline" style={{ backgroundColor: bg, color: fg, borderColor: `${fg}33` }}>
      {label}
    </Badge>
  );
}
