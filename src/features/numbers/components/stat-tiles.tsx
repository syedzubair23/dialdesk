import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusPill } from "@/components/status-pill";
import { LEAD_STATUSES, type PillStatus } from "@/lib/lead-status";
import type { Numbers } from "../queries";

const ORDER: PillStatus[] = [...LEAD_STATUSES, "dnc"];

export function StatTiles({ byStatus }: { byStatus: Numbers["byStatus"] }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {ORDER.map((s) => (
        <Card key={s} size="sm">
          <CardHeader>
            <CardDescription><StatusPill status={s} /></CardDescription>
            <CardTitle className="text-2xl font-semibold tabular-nums">{(byStatus[s] ?? 0).toLocaleString("en-US")}</CardTitle>
          </CardHeader>
        </Card>
      ))}
    </div>
  );
}
