import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusPill } from "@/components/status-pill";
import { formatSize } from "@/lib/format";
import type { Lead } from "@/lib/lead";
import { LeadFacts } from "./lead-facts";
import { PhoneActions } from "./phone-actions";
import type { PhoneNote } from "@/features/leads/phone-notes";

type Props = { lead: Lead; phoneNotes?: Record<string, PhoneNote>; linkOthers?: boolean; children?: React.ReactNode };

/** The one thing on screen that matters: who to call, why they're worth it, and the outcome. */
export function CallCard({ lead, phoneNotes, linkOthers, children }: Props) {
  const size = formatSize(lead.size);
  return (
    <Card className="gap-6">
      <CardHeader className="gap-2">
        <div className="flex flex-wrap items-center gap-2 text-muted-foreground">
          <StatusPill status={lead.dnc ? "dnc" : lead.status} />
          {lead.region && <span>{lead.region}</span>}
          {size && <span className="font-medium text-foreground">{size}</span>}
        </div>
        <CardTitle role="heading" aria-level={2} className="text-xl font-semibold tracking-tight">
          {lead.name ?? "Name not on record"}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        {!lead.dnc && <PhoneActions phones={lead.phones} notes={phoneNotes} linkOthers={linkOthers} />}
        <LeadFacts lead={lead} />
        {children}
      </CardContent>
    </Card>
  );
}
