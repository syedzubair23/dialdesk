import { REGIONS_LABEL } from "@/lib/regions";
import { inline } from "@/lib/labels";
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { NextLeadButton } from "./next-lead-button";

import type { QueueRegion } from "../filters";

export function EmptyQueue({ exhausted, regions }: { exhausted: boolean; regions: readonly QueueRegion[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{exhausted ? "No leads available" : "Ready when you are"}</CardTitle>
        <CardDescription>
          {exhausted
            ? `Choose more ${inline(REGIONS_LABEL)} or check your follow-ups.`
            : "Press Next lead to get the best lead nobody has called yet."}
        </CardDescription>
      </CardHeader>
      {!exhausted && <CardFooter><NextLeadButton regions={regions} /></CardFooter>}
    </Card>
  );
}
