import { formatSize, monthYear } from "@/lib/format";
import { safeLink, type Lead } from "@/lib/lead";

function Fact({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs text-subtle-foreground">{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

export function LeadFacts({ lead }: { lead: Lead }) {
  const first = monthYear(lead.first_listed);
  const latest = monthYear(lead.last_listed);
  const link = safeLink(lead.source_url);
  return (
    <dl className="grid gap-4 sm:grid-cols-2">
      {lead.site_location && <Fact label="Location" value={lead.site_location} />}
      {lead.mailing_address && lead.mailing_address !== lead.site_location && (
        <Fact label="Address" value={lead.mailing_address} />
      )}
      {first && (
        <Fact label="First seen" value={latest && (lead.last_listed ?? "") > (lead.first_listed ?? "") && latest !== first ? `${first}, last seen ${latest}` : first} />
      )}
      {lead.consumer_ref && <Fact label="Reference" value={<span className="tabular-nums">{lead.consumer_ref}</span>} />}
      {link && (
        <Fact label="Link" value={<a href={link} target="_blank" rel="noopener noreferrer" className="break-all underline underline-offset-4">{link}</a>} />
      )}
      {formatSize(lead.size) == null && !lead.site_location && <Fact label="Details" value="Only the name and number are known" />}
    </dl>
  );
}
