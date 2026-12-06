import { shortDate } from "./slip";

export type TimelineContext = { workers: Map<number, string>; slots: Map<number, string> };
type Detail = Record<string, unknown>;

const text = (v: unknown) => (typeof v === "string" ? v : "");
const slotAt = (ctx: TimelineContext, v: unknown) => ctx.slots.get(Number(v)) ?? "";
const join = (...parts: string[]) => parts.filter(Boolean).join(", ");

function assigned(d: Detail, ctx: TimelineContext): string {
  const helpers = Array.isArray(d.helperIds) ? d.helperIds.length : 0;
  const lead = ctx.workers.get(Number(d.leadWorkerId)) ?? "a worker";
  const who = helpers > 0 ? `${lead} (+${helpers} helper${helpers === 1 ? "" : "s"})` : lead;
  const day = text(d.date) ? shortDate(text(d.date)) : "";
  return `Assigned to ${join(who, slotAt(ctx, d.slotId), day)}${d.offDay ? " (off-day override)" : ""}`;
}

function place(v: unknown, ctx: TimelineContext): string {
  const p = (v ?? {}) as Detail;
  return [text(p.date) ? shortDate(text(p.date)) : "", slotAt(ctx, p.slotId)].filter(Boolean).join(" ");
}

const UNASSIGNED: Record<string, string> = {
  worker_deactivated: "Back in the backlog: worker deactivated",
  slot_off: "Back in the backlog: slot switched off",
};

/** One plain sentence per job event. Details are read defensively: old or odd rows still render. */
export function describeEvent(kind: string, d: Detail, ctx: TimelineContext): string {
  switch (kind) {
    case "created": return d.source ? `Created (${text(d.source)})` : "Created";
    case "assigned": return assigned(d, ctx);
    case "unassigned": return UNASSIGNED[text(d.reason)] ?? "Unassigned";
    case "rescheduled": return d.reason === "slot_off" ? "Slot switched off: waits without a slot" : `Moved from ${place(d.from, ctx)} to ${place(d.to, ctx)}`;
    case "done": return text(d.doneDate) ? `Marked done for ${shortDate(text(d.doneDate))}` : "Marked done";
    case "undo_done": return "Done was undone";
    case "cancelled": return `Cancelled: ${[text(d.reason), text(d.note)].filter(Boolean).join(" — ")}`;
    case "rebooked":
      if (d.toJobId != null) return `Rebooked as job ${text(String(d.toJobId))}`;
      if (d.fromJobId != null) return `Rebooked from job ${text(String(d.fromJobId))}`;
      return d.by === "caller" ? "Rebooked by the caller" : "Rebooked";
    case "confirmed": return "Confirmed";
    case "price_changed": return "Price changed";
    default: return kind;
  }
}
