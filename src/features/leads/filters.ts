import config from "@config";
import { withUnit } from "@/lib/format";
import { z } from "zod";
import { DEFAULT_REGION, REGIONS } from "@/lib/regions";
import { LEAD_STATUSES, type PillStatus } from "@/lib/lead-status";
import type { Role } from "@/lib/guard-core";

export const LEAD_SORTS = ["name", "status", "region", "size", "last_listed", "next_follow_up_at", "updated_at"] as const;
export const LEAD_FILTER_STATUSES = [...LEAD_STATUSES, "dnc"] as const;
export type LeadSort = (typeof LEAD_SORTS)[number];
export type LeadDirection = "asc" | "desc";
export const DEFAULT_LEAD_SORT = "updated_at";
export const defaultLeadDirection = (sort: LeadSort): LeadDirection =>
  sort === "name" || sort === "status" || sort === "region" || sort === "next_follow_up_at" ? "asc" : "desc";

/**
 * Less-used filters live in the "Filter" menu (Linear style); status and region stay as dropdowns.
 * Values within one field are OR, different fields are AND. Each is a comma list in the URL.
 */
export const EXTRA_FILTERS = {
  phone: { label: "Phone", values: { has: "Has phone", missing: "Missing phone", installer: "Shared number" } },
  follow: { label: "Follow-up", values: { overdue: "Overdue", today: "Due today", week: "Next 7 days", none: "None scheduled" } },
  missing: { label: "Missing details", values: { site: "Site location", mailing: "Mailing address", name: "Name" } },
} as const;
export type ExtraFilter = keyof typeof EXTRA_FILTERS;
export const EXTRA_FILTER_KEYS = Object.keys(EXTRA_FILTERS) as ExtraFilter[];
type ExtraValues = { [K in ExtraFilter]?: (keyof (typeof EXTRA_FILTERS)[K]["values"])[] };
/**
 * Size is one range, `size=MIN-MAX` in the URL, either end open ("50-", "-10"). Real data is usually
 * skewed, so the slider moves through the stops set in dialdesk.config.ts rather than a straight scale.
 */
export const SIZE_STOPS = config.size.stops;
export const SIZE_PRESETS = config.size.presets;
export type SizeRange = { min: number | null; max: number | null };

export function parseSize(value: unknown): SizeRange | null {
  const m = typeof value === "string" ? /^(\d+(?:\.\d+)?)?-(\d+(?:\.\d+)?)?$/.exec(value.trim()) : null;
  if (!m || (!m[1] && !m[2])) return null;
  const [a, b] = [m[1] ? Number(m[1]) : null, m[2] ? Number(m[2]) : null];
  return a != null && b != null && a > b ? { min: b, max: a } : { min: a, max: b };
}
export const formatSizeRange = ({ min, max }: SizeRange) => `${min ?? ""}-${max ?? ""}`;
export function sizeRangeLabel({ min, max }: SizeRange): string {
  if (min == null) return `Under ${withUnit(max!)}`;
  if (max == null) return `${withUnit(min)}+`;
  return `${min}–${withUnit(max)}`;
}

/** Owner is admin-only on All leads; values are caller ids or "none" (unassigned). */
export const NO_OWNER = "none";

export type LeadFilters = {
  scope: "mine" | "all"; page: number; q?: string; status?: PillStatus; region: string;
  sort?: LeadSort; direction?: LeadDirection; owner?: string[]; size?: string;
} & ExtraValues;

export function leadsHref(f: LeadFilters) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(f)) {
    if (Array.isArray(value) ? value.length : value && !(key === "scope" && value === "mine")) params.set(key, String(value));
  }
  return `/leads?${params}`;
}

export { DEFAULT_REGION };

/** "a,b" (or repeated params) → unique non-empty strings. */
function list(value: string | string[] | undefined): string[] {
  const raw = (Array.isArray(value) ? value.join(",") : value ?? "").split(",").map((v) => v.trim()).filter(Boolean);
  return [...new Set(raw)];
}

const pick = <T,>(schema: z.ZodType<T>, value: unknown): T | undefined => {
  const r = schema.safeParse(value);
  return r.success ? r.data : undefined;
};

/** URL search params → safe filters. `scope=all` only for admins. */
export function parseFilters(params: Record<string, string | string[] | undefined>, role: Role): LeadFilters {
  const scope = role === "admin" && params.scope === "all" ? "all" : "mine";
  const f: LeadFilters = {
    scope,
    page: pick(z.coerce.number().int().min(1).max(2000), params.page) ?? 1,
    // All leads opens on the configured default region (if any); My leads shows every region so none of yours look missing.
    region: params.region === "any" ? "any" : pick(z.enum(REGIONS), params.region) ?? (scope === "all" ? DEFAULT_REGION ?? "any" : "any"),
  };
  const q = pick(z.string().trim().min(1).max(80), params.q);
  const status = pick(z.enum(LEAD_FILTER_STATUSES), params.status);
  for (const key of EXTRA_FILTER_KEYS) {
    const values = list(params[key]).filter((v) => v in EXTRA_FILTERS[key].values);
    if (values.length) (f as Record<string, unknown>)[key] = values;
  }
  const size = parseSize(params.size);
  if (size) f.size = formatSizeRange(size);
  if (f.scope === "all") {
    const owners = list(params.owner).filter((v) => /^[\w-]{1,64}$/.test(v)).slice(0, 20);
    if (owners.length) f.owner = owners;
  }
  const sort = pick(z.enum(LEAD_SORTS), params.sort);
  const direction = pick(z.enum(["asc", "desc"]), params.direction);
  if (q) f.q = q;
  if (status) f.status = status;
  if (sort) {
    f.sort = sort;
    if (direction) f.direction = direction;
  }
  return f;
}
