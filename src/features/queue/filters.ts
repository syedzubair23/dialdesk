import { z } from "zod";
import { DEFAULT_REGION, REGIONS } from "@/lib/regions";

export type QueueRegion = (typeof REGIONS)[number];

export const queueRegionsSchema = z.array(z.enum(REGIONS)).min(1).max(REGIONS.length)
  .transform((regions) => [...new Set(regions)]);
/** The configured default region, or every region (no filter) when there is none. */
export const DEFAULT_QUEUE_REGIONS: readonly QueueRegion[] = DEFAULT_REGION ? [DEFAULT_REGION] : REGIONS;

export function parseQueueRegions(value: string | string[] | undefined): readonly QueueRegion[] {
  const parsed = queueRegionsSchema.safeParse(typeof value === "string" ? [value] : value);
  return parsed.success ? parsed.data : DEFAULT_QUEUE_REGIONS;
}
