import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { HandoverButton } from "@/features/money/components/handover-button";
import type { WorkerHolding } from "@/features/money/queries";
import { formatMoney } from "@/lib/format";

/** Cash the worker collected, gave back, and still holds; admins record a hand-over here. */
export function WorkerMoney({ holding, workerName, today }: { holding: WorkerHolding; workerName: string; today: string }) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>Money</CardTitle>
        <HandoverButton workerId={holding.workerId} workerName={workerName} today={today} size="default" />
      </CardHeader>
      <CardContent>
        <dl className="grid grid-cols-3 gap-3">
          {[["Collected", holding.collected], ["Handed over", holding.handedOver], ["Holding", holding.holding]].map(([label, value]) => (
            <div key={label} className="flex flex-col gap-0.5">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="font-medium tabular-nums">{formatMoney(Number(value))}</dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  );
}
