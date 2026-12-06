import "server-only";
import { db } from "@/lib/db";
import { OPEN_JOB } from "./write-guard";

/** A customer the New job dialog can pick (do-not-call leads never appear). No phone numbers leave the server. */
export type LeadPick = { id: number; name: string | null; area: string | null; region: string | null; size: number | null; hasOpenJob: boolean };

const LIMIT = 20;

/**
 * Up to 20 leads by name or area (substring), or by phone when the query is only digits (4+): a prefix match on the
 * lead_phones primary key, so it never scans leads. Under two characters there is nothing to search.
 */
export function searchSql(raw: string): { sql: string; args: string[] } | null {
  const q = raw.trim().slice(0, 60);
  if (q.length < 2) return null;
  const digits = q.replace(/[\s-]/g, "");
  const match = /^\d{4,}$/.test(digits)
    ? { sql: "l.id IN (SELECT lead_id FROM lead_phones WHERE digits GLOB ?)", args: [`${digits}*`] }
    : { sql: "(l.name LIKE ? OR l.site_location LIKE ?)", args: [`%${q}%`, `%${q}%`] };
  return {
    sql: `SELECT l.id, l.name, l.site_location, l.region, l.size, EXISTS (${OPEN_JOB.replace("lead_id = ?", "lead_id = l.id")}) AS open_job
            FROM leads l WHERE l.dnc = 0 AND ${match.sql} ORDER BY l.name COLLATE NOCASE, l.id LIMIT ${LIMIT}`,
    args: match.args,
  };
}

export async function searchLeadsFor(raw: string): Promise<LeadPick[]> {
  const q = searchSql(raw);
  if (!q) return [];
  const rows = await db().all(q.sql, q.args);
  return rows.map((r) => ({
    id: Number(r.id), name: r.name == null ? null : String(r.name), area: r.site_location == null ? null : String(r.site_location),
    region: r.region == null ? null : String(r.region), size: r.size == null ? null : Number(r.size), hasOpenJob: Number(r.open_job) === 1,
  }));
}
