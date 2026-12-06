import { redirect } from "next/navigation";
import { requireUser } from "@/lib/guard";
import { leadsHref, parseFilters } from "@/features/leads/filters";
import { listLeads, PAGE_SIZE } from "@/features/leads/queries";
import { LeadsFilters } from "@/features/leads/components/leads-filters";
import { LeadsTable } from "@/features/leads/components/leads-table";
import { Pagination } from "@/features/leads/components/pagination";
import { listCallers } from "@/features/callers/queries";
import { AddLeadButton } from "@/features/leads/components/lead-form-buttons";
import config from "@config";

export default async function LeadsPage({ searchParams }: PageProps<"/leads">) {
  const user = await requireUser();
  const f = parseFilters(await searchParams, user.role);
  const { rows, total } = await listLeads(user, f);
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (f.page > pageCount) redirect(leadsHref({ ...f, page: pageCount }));
  const offset = (f.page - 1) * PAGE_SIZE;
  // Admin on All leads: bulk assign and the Owner filter both need the caller list.
  const callers = f.scope === "all" && user.role === "admin" ? await listCallers() : undefined;
  const formatCount = new Intl.NumberFormat(config.locale);
  // Admins choose who gets a lead they add; callers' leads are their own.
  const owners = user.role === "admin" ? (callers ?? await listCallers()).filter((c) => c.active).map(({ id, name }) => ({ id, name })) : undefined;
  return (
    <div data-viewport-list className="mx-auto flex h-full min-w-0 max-w-4xl flex-col gap-3">
      <LeadsTable leads={rows} filters={f} now={new Date().toISOString()}
        callers={callers} actions={<AddLeadButton owners={owners} />} toolbar={<LeadsFilters key={`${f.status ?? ""}|${f.region}`} f={f} callers={callers} />} />
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <p className="text-sm tabular-nums text-muted-foreground">
          {rows.length
            ? `${formatCount.format(offset + 1)}–${formatCount.format(offset + rows.length)} of ${formatCount.format(total)} results`
            : `${formatCount.format(total)} results`}
        </p>
        <Pagination f={f} pageCount={pageCount} />
      </div>
    </div>
  );
}
