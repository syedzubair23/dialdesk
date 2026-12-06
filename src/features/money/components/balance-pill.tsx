import { Badge } from "@/components/ui/badge";
import { statusStyle, type PillStatus } from "@/lib/lead-status";

/** "Owes" in the Interested pair, "In credit" in the Recurring pair; nothing when the balance is settled. */
export function BalancePill({ balance }: { balance: number }) {
  if (balance === 0) return null;
  const pair: PillStatus = balance > 0 ? "interested" : "recurring";
  const { bg, fg } = statusStyle(pair);
  return <Badge variant="outline" style={{ backgroundColor: bg, color: fg, borderColor: `${fg}33` }}>{balance > 0 ? "Owes" : "In credit"}</Badge>;
}
