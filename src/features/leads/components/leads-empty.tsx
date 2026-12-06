import Link from "next/link";
import { Inbox, SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { statusStyle } from "@/lib/lead-status";
import { EXTRA_FILTERS, EXTRA_FILTER_KEYS, leadsHref, type LeadFilters } from "../filters";

/** Says why the list is empty: filters hiding rows, or no leads owned yet. Each case offers one way out. */
export function LeadsEmpty({ filters: f }: { filters: LeadFilters }) {
  const applied = [f.region !== "any" && f.region, f.status && statusStyle(f.status).label, f.q && `“${f.q}”`,
    f.owner?.length && "Owner", f.size && "System size", ...EXTRA_FILTER_KEYS.filter((k) => f[k]?.length).map((k) => EXTRA_FILTERS[k].label)].filter(Boolean);
  const mine = f.scope === "mine";
  const [Icon, title, description, action] = applied.length
    ? [SearchX, "No leads match these filters", `Nothing in ${mine ? "your leads" : "all leads"} for ${applied.join(" · ")}.`,
      <Button key="clear" asChild variant="outline" className="bg-card">
        <Link href={leadsHref({ scope: f.scope, page: 1, region: "any", sort: f.sort, direction: f.direction })}>Clear filters</Link>
      </Button>]
    : mine
      ? [Inbox, "No leads yet", "A lead becomes yours when you take it from Next lead.",
        <Button key="next" asChild><Link href="/next">Go to Next lead</Link></Button>]
      : [Inbox, "No leads yet", "Import a CSV from Admin → Import, or run npm run import.", null];
  return (
    <Empty className="flex-1">
      <EmptyHeader>
        <EmptyMedia variant="icon"><Icon /></EmptyMedia>
        <EmptyTitle>{title}</EmptyTitle>
        <EmptyDescription>{description}</EmptyDescription>
      </EmptyHeader>
      {action && <EmptyContent>{action}</EmptyContent>}
    </Empty>
  );
}
