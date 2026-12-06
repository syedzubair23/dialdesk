import config from "@config";
import { formatMoney } from "@/lib/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PhoneText } from "@/features/privacy/components/phone-text";
import { formatWorks } from "../format";
import type { Worker } from "../queries";
import { WorkerStatus } from "./worker-status";

type Props = { worker: Worker; slots: { id: number; label: string }[]; daysWorked: number; monthLabel: string };

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-4">
      <dt className="w-32 shrink-0 text-muted-foreground">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

export function WorkerSummary({ worker, slots, daysWorked, monthLabel }: Props) {
  return (
    <Card>
      <CardHeader><CardTitle className="flex items-center gap-2">Details <WorkerStatus active={worker.active} /></CardTitle></CardHeader>
      <CardContent>
        <dl className="flex flex-col gap-2">
          <Row label="Phone"><PhoneText value={worker.phone} /></Row>
          <Row label="Area">{worker.area ?? "—"}</Row>
          <Row label={config.worker.idLabel}>{worker.id_number ?? "—"}</Row>
          <Row label="Daily rate">{worker.daily_rate == null ? "—" : formatMoney(worker.daily_rate)}</Row>
          <Row label="Works">{formatWorks(worker.slots, slots)}</Row>
          <Row label={`Days worked, ${monthLabel}`}><span className="tabular-nums">{daysWorked}</span></Row>
          {worker.notes && <Row label="Notes"><span className="whitespace-pre-wrap">{worker.notes}</span></Row>}
        </dl>
      </CardContent>
    </Card>
  );
}
