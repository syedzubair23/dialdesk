"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { ArrowDown, ArrowDownUp, ArrowUp, Columns3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import {
  DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatusPill } from "@/components/status-pill";
import config from "@config";
import { dueLabel, formatSize } from "@/lib/format";
import { REGION_LABEL } from "@/lib/regions";
import type { LeadListRow } from "../queries";
import { safeLink } from "@/lib/lead";
import { LeadsEmpty } from "./leads-empty";
import { TruncatedText } from "@/components/truncated-text";
import { BulkAssignBar } from "./bulk-assign-bar";
import { Checkbox } from "@/components/ui/checkbox";
import type { Caller } from "@/features/callers/queries";
import { PhoneText } from "@/features/privacy/components/phone-text";
import { CopyPhoneButton } from "@/features/privacy/components/copy-phone-button";
import { DEFAULT_LEAD_SORT, defaultLeadDirection, leadsHref, type LeadFilters, type LeadSort } from "../filters";

type Column = {
  id: keyof LeadListRow;
  label: string;
  sort?: LeadSort;
  className?: string;
  cell: (lead: LeadListRow, now: string) => ReactNode;
};

const columns: Column[] = [
  { id: "name", label: "Name", sort: "name", className: "max-w-56",
    cell: (l) => (
      <Link href={`/leads/${l.id}`} className="block font-medium hover:underline">
        <TruncatedText text={l.name ?? "Name not on record"} />
      </Link>
    ) },
  { id: "status", label: "Status", sort: "status", cell: (l) => <StatusPill status={l.dnc ? "dnc" : l.status} /> },
  { id: "region", label: REGION_LABEL, sort: "region", cell: (l) => l.region },
  { id: "size", label: config.size.label, sort: "size", className: "text-right tabular-nums", cell: (l) => formatSize(l.size) },
  { id: "phones", label: "Phone", className: "tabular-nums", cell: (l) => l.phones[0] && (
      <span className="inline-flex items-center gap-1">
        <PhoneText value={l.phones[0]} />
        {/* Shown on row hover or focus; always shown on touch screens, which have no hover. */}
        <CopyPhoneButton value={l.phones[0]} size="sm"
          className="opacity-0 group-hover/row:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100" />
      </span>
    ) },
  { id: "consumer_ref", label: "Reference", className: "tabular-nums", cell: (l) => l.consumer_ref },
  { id: "site_location", label: "Location", cell: (l) => <Address value={l.site_location} /> },
  { id: "mailing_address", label: "Address", cell: (l) => <Address value={l.mailing_address} /> },
  { id: "last_listed", label: "Last seen", sort: "last_listed", cell: (l) => l.last_listed },
  { id: "next_follow_up_at", label: "Next follow-up", sort: "next_follow_up_at",
    cell: (l, now) => l.next_follow_up_at && dueLabel(l.next_follow_up_at, new Date(now)).text },
  { id: "source_url", label: "Link",
    cell: (l) => safeLink(l.source_url) && (
      <a href={safeLink(l.source_url)!} target="_blank" rel="noopener noreferrer"
        aria-label={`Link for ${l.name ?? "this lead"} (opens in a new tab)`}
        className="font-medium underline underline-offset-4">
        Open
      </a>
    ) },
  { id: "updated_at", label: "Last updated", sort: "updated_at", cell: (l) => l.updated_at?.slice(0, 10) },
];

function Address({ value }: { value: string | null }) {
  return value && <TruncatedText text={value} className="max-w-72" />;
}

// Caller-first defaults; bump the key's version to give everyone a new default once. Region is left out because the filter shows it.
// From tablet width up, Checkbox and Name stay put while scrolling sideways. On phones they scroll
// with the rest: a pinned Name would eat half a 375px screen. Sticky cells need an opaque background
// that matches the row's state (hover is muted at 50% over the card), or scrolled text shows through.
const STICKY_BODY = "md:sticky md:z-10 bg-card group-hover/row:bg-[color-mix(in_oklab,var(--muted)_50%,var(--card))] group-data-[state=selected]/row:bg-muted";
// Header corner cells stick to the top always (like the header row) and to the left from md up.
const STICKY_HEAD = "sticky top-0 z-30 bg-muted";
// Exactly 40px so the Name column's left-10 offset leaves no gap for scrolled text to show through.
const CHECK_COL = "md:left-0 w-10 min-w-10 max-w-10 px-3";
const NAME_EDGE = "md:shadow-[inset_-1px_0_0_var(--border)]";

const storageKey = "dialdesk.leads.columns.v1";
const defaultColumns = "name,status,phones,size,next_follow_up_at,source_url,updated_at";
let sessionColumns: string | undefined;

function readColumns() {
  if (sessionColumns !== undefined) return sessionColumns;
  try {
    return localStorage.getItem(storageKey) ?? defaultColumns;
  } catch {
    return defaultColumns;
  }
}

function subscribeToColumns(listener: () => void) {
  window.addEventListener("storage", listener);
  window.addEventListener(storageKey, listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener(storageKey, listener);
  };
}

function saveColumns(value: string) {
  try {
    localStorage.setItem(storageKey, value);
  } catch {
    sessionColumns = value;
  }
  window.dispatchEvent(new Event(storageKey));
}

export function LeadsTable({ leads, filters, now, toolbar, actions, callers }: {
  leads: LeadListRow[]; filters: LeadFilters; now: string; toolbar: ReactNode; actions?: ReactNode;
  /** Admin on All leads only: enables row selection and bulk assign. */
  callers?: Caller[];
}) {
  const preferences = useSyncExternalStore(subscribeToColumns, readColumns, () => defaultColumns);
  const selected = new Set(preferences.split(","));
  const visible = columns.filter(({ id }) => id === "name" || selected.has(id));
  const sort = filters.sort ?? DEFAULT_LEAD_SORT;
  const direction = filters.direction ?? defaultLeadDirection(sort);
  const tableRegion = useRef<HTMLDivElement>(null);
  const resultsHref = leadsHref(filters);
  useEffect(() => {
    if (tableRegion.current) tableRegion.current.scrollTop = 0;
  }, [resultsHref]);

  // Row selection belongs to one page of results; a new page, sort or filter starts empty.
  const [selection, setSelection] = useState<{ href: string; versions: Map<number, number> }>({ href: "", versions: new Map() });
  const picked = selection.href === resultsHref ? selection.versions : new Map<number, number>();
  const selectable = Boolean(callers);
  const allPicked = leads.length > 0 && leads.every((l) => picked.has(l.id));
  const pick = (next: Map<number, number>) => setSelection({ href: resultsHref, versions: next });
  const toggle = (lead: LeadListRow, on: boolean) => {
    const next = new Map(picked);
    if (on) next.set(lead.id, lead.version); else next.delete(lead.id);
    pick(next);
  };

  return (
    <>
      <div className="flex shrink-0 items-center justify-between gap-2">
        <h1 className="text-xl font-semibold tracking-tight">{filters.scope === "all" ? "All leads" : "My leads"}</h1>
        <div className="flex items-center gap-2">
        {actions}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" className="bg-card"><Columns3 /> Columns</Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            {columns.map(({ id, label }) => (
              <DropdownMenuCheckboxItem key={id} checked={id === "name" || selected.has(id)} disabled={id === "name"}
                onSelect={(event) => event.preventDefault()}
                onCheckedChange={(checked) => {
                  const next = new Set(selected);
                  if (checked) next.add(id);
                  else next.delete(id);
                  saveColumns([...next].join(","));
                }}
              >
                {label}
              </DropdownMenuCheckboxItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem disabled={preferences === defaultColumns} onSelect={() => saveColumns(defaultColumns)}>
              Reset to default
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        </div>
      </div>
      {toolbar}
      {selectable && picked.size > 0 && (
        <BulkAssignBar callers={callers!} onDone={() => pick(new Map())}
          selected={[...picked].map(([leadId, version]) => ({ leadId, version }))} />
      )}
      <Card className="min-h-0 flex-1 gap-0 overflow-hidden p-0">
        {!leads.length ? <LeadsEmpty filters={filters} /> : <Table containerProps={{ className: "min-h-0 flex-1" }} scrollbars="both" verticalBarClassName="top-10!"
          viewportProps={{ ref: tableRegion, tabIndex: 0, role: "region", "aria-label": "Lead results" }}>
          <TableHeader className="sticky top-0 z-20 bg-muted">
            <TableRow>
              {selectable && (
                <TableHead className={cn(CHECK_COL, STICKY_HEAD)}>
                  <Checkbox aria-label="Select all leads on this page" checked={allPicked ? true : picked.size ? "indeterminate" : false}
                    onCheckedChange={(on) => pick(on === true ? new Map(leads.map((l) => [l.id, l.version])) : new Map())} />
                </TableHead>
              )}
              {visible.map((column) => {
                const active = column.sort === sort;
                const Icon = active ? (direction === "asc" ? ArrowUp : ArrowDown) : ArrowDownUp;
                return (
                  <TableHead key={column.id} scope="col"
                    className={cn(column.className, column.id === "name" && [STICKY_HEAD, NAME_EDGE, selectable ? "md:left-10" : "md:left-0"])}
                    aria-sort={active ? (direction === "asc" ? "ascending" : "descending") : undefined}
                  >
                    {column.sort ? (
                      <Link className="inline-flex items-center gap-1.5 rounded-sm py-2 hover:underline"
                        href={leadsHref({ ...filters, page: 1, sort: column.sort,
                          direction: active ? (direction === "asc" ? "desc" : "asc") : defaultLeadDirection(column.sort) })}
                      >
                        {column.label} <Icon className="size-3.5" aria-hidden />
                      </Link>
                    ) : column.label}
                  </TableHead>
                );
              })}
            </TableRow>
          </TableHeader>
          <TableBody>
            {leads.map((lead) => (
              <TableRow key={lead.id} className="group/row" data-state={picked.has(lead.id) ? "selected" : undefined}>
                {selectable && (
                  <TableCell className={cn(CHECK_COL, STICKY_BODY)}>
                    <Checkbox aria-label={`Select ${lead.name ?? "lead"}`} checked={picked.has(lead.id)}
                      onCheckedChange={(on) => toggle(lead, on === true)} />
                  </TableCell>
                )}
                {visible.map((column) => (
                  <TableCell key={column.id}
                    className={cn(column.className, column.id === "name" && [STICKY_BODY, NAME_EDGE, selectable ? "md:left-10" : "md:left-0"])}>{column.cell(lead, now) ?? "–"}</TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>}
      </Card>
    </>
  );
}
