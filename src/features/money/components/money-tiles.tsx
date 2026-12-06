import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatMoney } from "@/lib/format";

type Props = { held: number; owingCount: number; owingTotal: number; collected: number; monthLabel: string };

/** Three headline numbers, in the same tile shape as the Numbers page. */
export function MoneyTiles({ held, owingCount, owingTotal, collected, monthLabel }: Props) {
  const tiles = [
    { label: "Held by workers", value: formatMoney(held), hint: "Collected, not yet handed over" },
    { label: "Customers owing", value: String(owingCount), hint: `${formatMoney(owingTotal)} in total` },
    { label: "Collected this month", value: formatMoney(collected), hint: monthLabel },
  ];
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {tiles.map((t) => (
        <Card key={t.label} size="sm">
          <CardHeader>
            <CardDescription>{t.label}</CardDescription>
            <CardTitle className="text-2xl font-semibold tabular-nums">{t.value}</CardTitle>
            <CardDescription>{t.hint}</CardDescription>
          </CardHeader>
        </Card>
      ))}
    </div>
  );
}
