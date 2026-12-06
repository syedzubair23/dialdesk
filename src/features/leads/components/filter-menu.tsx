"use client";

import { ListFilter, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuSub, DropdownMenuSubContent,
  DropdownMenuSubTrigger, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Caller } from "@/features/callers/queries";
import { EXTRA_FILTERS, EXTRA_FILTER_KEYS, NO_OWNER, sizeRangeLabel, parseSize, type LeadFilters } from "../filters";
import { SizeRangeFilter } from "./size-range-filter";

export type FilterKey = keyof typeof EXTRA_FILTERS | "owner";
type Field = { key: FilterKey; label: string; options: [string, string][] };

/** The fields this viewer can filter by. Owner only for admins on All leads (callers given). */
function fields(callers?: Caller[]): Field[] {
  const list: Field[] = EXTRA_FILTER_KEYS.map((key) => ({
    key, label: EXTRA_FILTERS[key].label, options: Object.entries(EXTRA_FILTERS[key].values),
  }));
  if (callers) {
    list.unshift({ key: "owner", label: "Owner",
      options: [[NO_OWNER, "Unassigned"], ...callers.map((c): [string, string] => [c.id, c.name])] });
  }
  return list;
}

const chosen = (f: LeadFilters, key: FilterKey) => (f[key] ?? []) as string[];

type Props = {
  f: LeadFilters; callers?: Caller[]; disabled?: boolean;
  onChange: (key: FilterKey, values: string[]) => void; onSize: (size: string | undefined) => void;
};

/** Linear-style "Filter" menu: pick a field, tick any number of values; the menu stays open. */
export function FilterMenu({ f, callers, disabled, onChange, onSize }: Props) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className="bg-card" disabled={disabled}><ListFilter /> Filter</Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-52">
        {fields(callers).map(({ key, label, options }) => {
          const values = chosen(f, key);
          return (
            <DropdownMenuSub key={key}>
              <DropdownMenuSubTrigger>
                {label}
                {values.length > 0 && <span className="ml-auto pr-1 text-xs tabular-nums text-muted-foreground">{values.length}</span>}
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent className="w-52 p-0">
                <ScrollArea viewportProps={{ className: "max-h-72 p-1" }}>
                {options.map(([value, text]) => (
                  <DropdownMenuCheckboxItem key={value} checked={values.includes(value)} onSelect={(e) => e.preventDefault()}
                    onCheckedChange={(on) => onChange(key, on ? [...values, value] : values.filter((v) => v !== value))}>
                    {text}
                  </DropdownMenuCheckboxItem>
                ))}
                </ScrollArea>
              </DropdownMenuSubContent>
            </DropdownMenuSub>
          );
        })}
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>
            System size
            {f.size && <span className="ml-auto pr-1 text-xs tabular-nums text-muted-foreground">1</span>}
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent className="p-0">
            <SizeRangeFilter key={f.size ?? ""} value={f.size} onApply={onSize} />
          </DropdownMenuSubContent>
        </DropdownMenuSub>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** One chip per active field: "Phone is Missing phone ×". */
export function FilterChips({ f, callers, onChange, onSize, onClearAll }: Omit<Props, "disabled"> & { onClearAll: () => void }) {
  const active = fields(callers).filter(({ key }) => chosen(f, key).length);
  const size = parseSize(f.size);
  if (!active.length && !size) return null;
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-2">
      {active.map(({ key, label, options }) => {
        const names = chosen(f, key).map((v) => options.find(([o]) => o === v)?.[1] ?? v);
        const text = names.length > 2 ? `any of ${names.length}` : names.join(" or ");
        return (
          <span key={key} title={names.join(", ")}
            className="inline-flex h-8 items-center gap-1 rounded-(--radius-control) border bg-card pl-2.5 text-sm">
            <span className="text-muted-foreground">{label} is</span> <span className="font-medium">{text}</span>
            <Button variant="ghost" size="icon-xs" className="mr-0.5" aria-label={`Remove ${label} filter`} onClick={() => onChange(key, [])}>
              <X />
            </Button>
          </span>
        );
      })}
      {size && (
        <span className="inline-flex h-8 items-center gap-1 rounded-(--radius-control) border bg-card pl-2.5 text-sm">
          <span className="text-muted-foreground">System size is</span> <span className="font-medium tabular-nums">{sizeRangeLabel(size)}</span>
          <Button variant="ghost" size="icon-xs" className="mr-0.5" aria-label="Remove System size filter" onClick={() => onSize(undefined)}>
            <X />
          </Button>
        </span>
      )}
      {active.length + (size ? 1 : 0) > 1 && <Button variant="ghost" size="sm" onClick={onClearAll}>Clear all</Button>}
    </div>
  );
}
