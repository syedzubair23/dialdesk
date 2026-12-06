"use client";

import { REGIONS_LABEL } from "@/lib/regions";
import { inline } from "@/lib/labels";
import { ChevronDown } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { REGIONS } from "@/lib/regions";
import type { QueueRegion } from "../filters";

export function QueueRegionPicker({ regions }: { regions: readonly QueueRegion[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function toggle(region: QueueRegion, checked: boolean) {
    const next = checked ? [...regions, region] : regions.filter((selected) => selected !== region);
    const params = new URLSearchParams();
    for (const selected of next) params.append("region", selected);
    startTransition(() => router.replace(`/next?${params}`, { scroll: false }));
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className="self-start">
          Queue {inline(REGIONS_LABEL)}: {regions.length === 1 ? regions[0] : regions.length === REGIONS.length ? "All" : `${regions.length} selected`}
          <ChevronDown aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="p-0">
        <ScrollArea viewportProps={{ className: "max-h-[var(--radix-dropdown-menu-content-available-height)] p-1" }}>
        <DropdownMenuLabel>Keep at least one selected</DropdownMenuLabel>
        {REGIONS.map((region) => (
          <DropdownMenuCheckboxItem
            key={region}
            checked={regions.includes(region)}
            disabled={pending || (regions.length === 1 && regions[0] === region)}
            onSelect={(event) => event.preventDefault()}
            onCheckedChange={(checked) => toggle(region, checked)}
          >
            {region}
          </DropdownMenuCheckboxItem>
        ))}
        </ScrollArea>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
