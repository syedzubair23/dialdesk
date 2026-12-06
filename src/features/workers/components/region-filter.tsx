"use client";
import { REGION_LABEL, REGIONS_LABEL } from "@/lib/regions";
import { inline } from "@/lib/labels";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { REGIONS } from "@/lib/regions";

const ALL = "all";

/** Filter the workers table by region through the ?region= URL param. */
export function RegionFilter({ value }: { value?: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const change = (v: string) => startTransition(() => router.push(v === ALL ? "/admin/workers" : `/admin/workers?region=${encodeURIComponent(v)}`, { scroll: false }));
  return (
    <Select value={value ?? ALL} onValueChange={change} disabled={pending}>
      <SelectTrigger aria-label={REGION_LABEL} className="w-full bg-card sm:w-44"><SelectValue /></SelectTrigger>
      <SelectContent position="popper">
        <SelectItem value={ALL}>{`All ${inline(REGIONS_LABEL)}`}</SelectItem>
        {REGIONS.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}
