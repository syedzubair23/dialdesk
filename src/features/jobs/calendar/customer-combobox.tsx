"use client";
import { formatSize } from "@/lib/format";
import { useEffect, useState } from "react";
import { ChevronsUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { FormControl } from "@/components/ui/form";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { searchLeads } from "../actions";
import type { LeadPick } from "../lead-search";

type Props = { value: LeadPick | null; onChange: (lead: LeadPick) => void; onBlur?: () => void; invalid?: boolean };

const DEBOUNCE_MS = 250;
const details = (l: LeadPick) => [l.area, l.region, formatSize(l.size)].filter(Boolean).join(" · ");

/** Search customers by name, area or phone as you type. Customers with an open job show why they can't be picked. */
export function CustomerCombobox({ value, onChange, onBlur, invalid }: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<{ query: string; leads: LeadPick[] }>({ query: "", leads: [] });
  const short = query.trim().length < 2;

  useEffect(() => {
    if (short) return;
    let live = true;
    const t = setTimeout(() => void searchLeads(query).then((leads) => { if (live) setFound({ query, leads }); }), DEBOUNCE_MS);
    return () => { live = false; clearTimeout(t); };
  }, [query, short]);

  const loading = !short && found.query !== query;
  const empty = short ? "Type a name, area or phone number" : loading ? "Searching…" : "No customers match";
  return (
    <Popover open={open} onOpenChange={(o) => { setOpen(o); if (!o) onBlur?.(); }}>
      <PopoverTrigger asChild>
        <FormControl>
          <Button type="button" variant="outline" role="combobox" aria-expanded={open} aria-invalid={invalid || undefined}
            className="w-full justify-between bg-card font-normal">
            <span className={value ? "truncate" : "truncate text-muted-foreground"}>{value ? value.name ?? `Lead ${value.id}` : "Search customers"}</span>
            <ChevronsUpDown className="text-muted-foreground" />
          </Button>
        </FormControl>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-(--radix-popover-trigger-width) p-0">
        <Command shouldFilter={false}>
          <CommandInput value={query} onValueChange={setQuery} placeholder="Name, area or phone" aria-label="Search customers" />
          <CommandList>
            <CommandEmpty>{empty}</CommandEmpty>
            {!short && !loading && found.leads.length > 0 && (
              <CommandGroup>
                {found.leads.map((l) => (
                  <CommandItem key={l.id} value={String(l.id)} disabled={l.hasOpenJob}
                    onSelect={() => { onChange(l); setOpen(false); }}>
                    <div className="flex min-w-0 flex-col">
                      <span className="truncate font-medium">{l.name ?? `Lead ${l.id}`}</span>
                      <span className="truncate text-xs text-muted-foreground">{l.hasOpenJob ? "Already has an open job" : details(l)}</span>
                    </div>
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
