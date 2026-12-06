"use client";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MenuEmpty } from "@/components/menu-empty";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

type Props = { workers: { id: number; name: string }[]; selected: Set<number> | null; onChange: (ids: number[]) => void };

const label = (workers: Props["workers"], selected: Set<number> | null) => {
  const names = workers.filter((w) => selected?.has(w.id)).map((w) => w.name);
  if (names.length === 0) return "All workers";
  return names.length === 1 ? names[0] : `${names.length} workers`;
};

/** Pick any number of workers by name (no colours); none ticked means everyone. The menu stays open while ticking. */
export function WorkerFilter({ workers, selected, onChange }: Props) {
  const ids = [...(selected ?? [])];
  const text = label(workers, selected);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className="bg-card" aria-label={`Workers: ${text}`}>
          {text} <ChevronDown className="text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-56 p-0">
        <ScrollArea viewportProps={{ className: "max-h-72 p-1" }}>
          {workers.length === 0 && (
            <>
              <MenuEmpty>No workers yet</MenuEmpty>
              <DropdownMenuItem asChild><Link href="/admin/workers">Add a worker</Link></DropdownMenuItem>
            </>
          )}
          {workers.map((w) => (
            <DropdownMenuCheckboxItem key={w.id} checked={selected?.has(w.id) ?? false} onSelect={(e) => e.preventDefault()}
              onCheckedChange={(on) => onChange(on ? [...ids, w.id] : ids.filter((id) => id !== w.id))}>
              {w.name}
            </DropdownMenuCheckboxItem>
          ))}
        </ScrollArea>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
