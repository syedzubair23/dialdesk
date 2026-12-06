"use client";

import { REGION_LABEL } from "@/lib/regions";
import { inline } from "@/lib/labels";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useTransition } from "react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { REGIONS } from "@/lib/regions";
import { statusStyle, type PillStatus } from "@/lib/lead-status";
import { EXTRA_FILTER_KEYS, LEAD_FILTER_STATUSES, leadsHref, type LeadFilters } from "../filters";
import type { Caller } from "@/features/callers/queries";
import { FilterChips, FilterMenu, type FilterKey } from "./filter-menu";

// "any" status is dropped by parseFilters; "any" region is kept so it survives paging.
const ANY = "any";
const TYPING_PAUSE_MS = 300;

export function LeadsFilters({ f, callers }: { f: LeadFilters; callers?: Caller[] }) {
  const router = useRouter();
  const search = useRef<HTMLInputElement>(null);
  const [pending, startTransition] = useTransition();

  const typing = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Back/forward can change q without remounting (the parent key ignores q); keep the box in step.
  useEffect(() => {
    const input = search.current;
    if (input && document.activeElement !== input) input.value = f.q ?? "";
  }, [f.q]);
  useEffect(() => () => clearTimeout(typing.current), []);

  function apply(changes: Partial<LeadFilters> = {}, typed = false) {
    clearTimeout(typing.current);
    const q = search.current?.value.trim() || undefined;
    if (typed && q === f.q) return;
    const href = leadsHref({ ...f, ...changes, page: 1, q });
    startTransition(() => {
      if (typed) router.replace(href, { scroll: false });
      else router.push(href, { scroll: false });
    });
  }

  const setFilter = (key: FilterKey, values: string[]) => apply({ [key]: values.length ? values : undefined });
  const setSize = (size: string | undefined) => apply({ size });
  const clearExtras = () => apply(Object.fromEntries([...EXTRA_FILTER_KEYS, "owner", "size"].map((k) => [k, undefined])));

  function onType(value: string) {
    clearTimeout(typing.current);
    const q = value.trim();
    if (q.length === 1) return; // one character matches nearly everything; wait for the second
    typing.current = setTimeout(() => apply({}, true), TYPING_PAUSE_MS);
  }

  return (
    <>
      <form method="get" role="search" aria-busy={pending} className="flex shrink-0 flex-wrap items-center gap-2"
        onSubmit={(event) => { event.preventDefault(); apply({}, true); }}>
        {f.scope === "all" && <input type="hidden" name="scope" value="all" />}
        {f.sort && <input type="hidden" name="sort" value={f.sort} />}
        {f.direction && <input type="hidden" name="direction" value={f.direction} />}
        <Input ref={search} type="search" name="q" defaultValue={f.q} maxLength={80} enterKeyHint="search"
          autoComplete="off" onChange={(event) => onType(event.target.value)}
          placeholder="Name, phone or reference" aria-label="Search leads" className="w-full sm:w-72" />
        <input type="hidden" name="status" value={f.status ?? ANY} />
        <input type="hidden" name="region" value={f.region} />
        <Select defaultValue={f.status ?? ANY} disabled={pending}
          onValueChange={(value: PillStatus | typeof ANY) => apply({ status: value === ANY ? undefined : value })}>
          <SelectTrigger aria-label="Status" className="max-w-full flex-1 bg-card sm:w-40 sm:flex-none"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ANY}>Any status</SelectItem>
            {LEAD_FILTER_STATUSES.map((s) => <SelectItem key={s} value={s}>{statusStyle(s).label}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select defaultValue={f.region} disabled={pending} onValueChange={(region) => apply({ region })}>
          <SelectTrigger aria-label={REGION_LABEL} className="max-w-full flex-1 bg-card sm:w-40 sm:flex-none"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ANY}>{`Any ${inline(REGION_LABEL)}`}</SelectItem>
            {REGIONS.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}
          </SelectContent>
        </Select>
        <FilterMenu f={f} callers={callers} disabled={pending} onChange={setFilter} onSize={setSize} />
      </form>
      <FilterChips f={f} callers={callers} onChange={setFilter} onSize={setSize} onClearAll={clearExtras} />
    </>
  );
}
