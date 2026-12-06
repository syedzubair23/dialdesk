import type { ScheduleWorker } from "@/features/workers/schedule-worker";

/** Workers in the job's region first. Null when there is nothing to group (no job region, or no worker on either side). */
export function splitByRegion(workers: ScheduleWorker[], region: string | null): { same: ScheduleWorker[]; other: ScheduleWorker[] } | null {
  if (!region) return null;
  const same = workers.filter((w) => w.region === region);
  if (same.length === 0 || same.length === workers.length) return null;
  return { same, other: workers.filter((w) => w.region !== region) };
}
