import Link from "next/link";
import { Building2, TriangleAlert } from "lucide-react";
import { statusStyle } from "@/lib/lead-status";
import type { PhoneNote } from "@/features/leads/phone-notes";

// The "interested" tint pair from ui-context.md: readable amber that isn't the destructive red.
const WARN = { background: "#FFF7A8", color: "#6B5A00" };
const SHOWN = 3;

/** Under a number: why calling it may be pointless (a shared number, or already used elsewhere). */
export function PhoneNoteView({ note, linkOthers }: { note: PhoneNote; linkOthers: boolean }) {
  const shown = note.others.slice(0, SHOWN);
  const more = note.others.length - shown.length;
  return (
    <div role="note" style={WARN} className="flex w-full flex-col gap-1 rounded-(--radius-control) px-3 py-2 text-sm">
      {note.installerCount && (
        <p className="flex items-start gap-1.5">
          <Building2 className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span><span className="font-medium">Shared number</span>, on {note.installerCount} leads. You&apos;ll likely reach an office or agent, not the person.</span>
        </p>
      )}
      {note.others.length > 0 && (
        <>
          <p className="flex items-start gap-1.5 font-medium">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            Already used on {note.others.length === 1 ? "another lead" : `${note.others.length} other leads`}
          </p>
          <ul className="flex flex-col gap-0.5 pl-6">
            {shown.map((o) => (
              <li key={o.id}>
                {linkOthers
                  ? <Link href={`/leads/${o.id}`} className="font-medium underline underline-offset-4">{o.name ?? "Name not on record"}</Link>
                  : <span className="font-medium">{o.name ?? "Name not on record"}</span>}
                {" · "}{o.dnc ? "Do not call" : o.live ? "Being called now" : statusStyle(o.status).label}
                {o.ownerName && ` · ${o.ownerName}`}
              </li>
            ))}
            {more > 0 && <li>and {more} more</li>}
          </ul>
        </>
      )}
    </div>
  );
}
