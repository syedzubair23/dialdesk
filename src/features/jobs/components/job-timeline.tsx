import { TIME_ZONE } from "@/lib/zone";
import type { JobEvent } from "../events";
import { describeEvent, type TimelineContext } from "../timeline-text";

const when = new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true });

/** One sentence per event, oldest first, with who did it and when (team time zone). */
export function JobTimeline({ events, context }: { events: Pick<JobEvent, "id" | "kind" | "detail" | "user_name" | "created_at">[]; context: TimelineContext }) {
  if (events.length === 0) return <p className="text-muted-foreground">No history yet.</p>;
  return (
    <ol className="flex flex-col gap-3">
      {events.map((e) => (
        <li key={e.id} className="flex flex-col">
          <span>{describeEvent(e.kind, e.detail, context)}</span>
          <span className="text-subtle-foreground">{e.user_name ?? "System"} · {when.format(new Date(e.created_at))}</span>
        </li>
      ))}
    </ol>
  );
}
