import { TIME_ZONE } from "@/lib/zone";
import { Card } from "@/components/ui/card";
import { dueLabel } from "@/lib/format";
import type { Call } from "@/features/leads/queries";
import { OUTCOMES } from "../outcomes";

const label = (o: string) => OUTCOMES.find((x) => x.value === o)?.label ?? o;
const when = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { timeZone: TIME_ZONE, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export function CallHistory({ calls, now }: { calls: Call[]; now: Date }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-sm font-semibold">Call history</h2>
      {!calls.length ? (
        <p className="text-muted-foreground">No calls logged yet.</p>
      ) : (
        <Card className="gap-0 p-0"><ol className="flex flex-col divide-y">
          {calls.map((c) => (
            <li key={c.id} className="flex flex-col gap-0.5 px-4 py-3">
              <p>
                <span className="font-medium">{label(c.outcome)}</span>
                <span className="text-muted-foreground"> · {when(c.created_at)}{c.user_name ? ` · ${c.user_name}` : ""}</span>
              </p>
              {c.note && <p className="text-muted-foreground">{c.note}</p>}
              {c.follow_up_at && <p className="text-xs text-subtle-foreground">Follow-up {dueLabel(c.follow_up_at, now).text}</p>}
            </li>
          ))}
        </ol></Card>
      )}
    </section>
  );
}
