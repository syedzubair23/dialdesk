import { createHash } from "node:crypto";
import type { ImportRow } from "./parse";

/**
 * The dedup key: the same reference, or (without one) the same first phone, is the same lead on every import.
 * Rows with neither are keyed by name + address, so re-importing the same file never doubles them.
 */
export function leadKey(row: ImportRow): string {
  const ref = row.reference?.toUpperCase();
  if (ref) return `ref:${ref}`;
  const tel = row.phones[0]?.replace(/\D/g, "");
  if (tel) return `tel:${tel}`;
  const basis = [row.name, row.address, row.location].map((v) => (v ?? "").toLowerCase()).join("|");
  return `row:${createHash("sha256").update(basis).digest("hex").slice(0, 16)}`;
}

/** Queue order when the file has no score: bigger first (log scale, so one huge value doesn't flatten the rest). */
export const defaultScore = (size: number | null) => Math.round(Math.log1p(Math.max(size ?? 0, 0)) * 10 * 1000) / 1000;
