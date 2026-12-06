import { Badge } from "@/components/ui/badge";
import { statusStyle, type PillStatus } from "@/lib/lead-status";
import type { PaymentState } from "../rules";

const STYLE: Record<PaymentState, { label: string; pair: PillStatus }> = {
  unpriced: { label: "No price", pair: "new" },
  unpaid: { label: "Unpaid", pair: "interested" },
  part: { label: "Part paid", pair: "contacted" },
  paid: { label: "Paid", pair: "booked" },
  credit: { label: "In credit", pair: "recurring" },
};

/** How a job stands against its price, in the same tint pairs as the status pills. */
export function PaymentStatePill({ state }: { state: PaymentState }) {
  const { label, pair } = STYLE[state];
  const { bg, fg } = statusStyle(pair);
  return <Badge variant="outline" style={{ backgroundColor: bg, color: fg, borderColor: `${fg}33` }}>{label}</Badge>;
}
