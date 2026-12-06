import { REGIONS } from "@/lib/regions";

export type WeekFilters = { workers: Set<number> | null; region: string | null };

/** `?workers=1,2&region=MEPCO` → filters; unknown values are dropped, an empty list means no filter. */
export function weekFilters(search: URLSearchParams): WeekFilters {
  const ids = (search.get("workers") ?? "").split(",").map(Number).filter((n) => Number.isInteger(n) && n > 0);
  const region = search.get("region");
  return { workers: ids.length ? new Set(ids) : null, region: region && (REGIONS as readonly string[]).includes(region) ? region : null };
}

/** The schedule URL with some params set (or removed with null), the rest kept. */
export function scheduleHref(search: URLSearchParams, changes: Record<string, string | null>): string {
  const q = new URLSearchParams(search.toString());
  for (const [k, v] of Object.entries(changes)) {
    if (v == null) q.delete(k);
    else q.set(k, v);
  }
  return `/admin/schedule?${q}`;
}
