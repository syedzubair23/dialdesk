import "server-only";
import { db } from "@/lib/db";
import type { SessionUser } from "@/lib/guard-core";
import { toLead, type Lead } from "@/lib/lead";
import { endOfTodayLocal, startOfTodayLocal } from "@/lib/dates";
import { DEFAULT_LEAD_SORT, NO_OWNER, defaultLeadDirection, parseSize, type LeadFilters, type LeadSort } from "./filters";

const SORT_SQL: Record<LeadSort, string> = {
  name: "name COLLATE NOCASE",
  status: "CASE WHEN dnc = 1 THEN 'dnc' ELSE status END",
  region: "region",
  size: "size",
  last_listed: "last_listed",
  next_follow_up_at: "next_follow_up_at",
  updated_at: "updated_at",
};

export const PAGE_SIZE = 25;

const blank = (col: string) => `(${col} IS NULL OR trim(${col}) = '')`;
const NO_PHONE = "phones IN ('', '[]')";

/** Filter-menu values → SQL. Each returns [condition, args]; one field's values are OR'ed. */
function extraConditions(f: LeadFilters, now: Date): { parts: string[]; args: unknown[] } {
  const parts: string[] = [];
  const args: unknown[] = [];
  const any = (conds: [string, unknown[]][]) => {
    if (!conds.length) return;
    parts.push(`(${conds.map(([c]) => c).join(" OR ")})`);
    args.push(...conds.flatMap(([, a]) => a));
  };
  const iso = (d: Date) => d.toISOString();
  any((f.phone ?? []).map((v): [string, unknown[]] => ({
    has: [`NOT ${NO_PHONE}`, []],
    missing: [NO_PHONE, []],
    installer: ["EXISTS (SELECT 1 FROM lead_phones lp JOIN shared_phones s ON s.digits = lp.digits WHERE lp.lead_id = leads.id)", []],
  } as Record<string, [string, unknown[]]>)[v]));
  any((f.follow ?? []).map((v): [string, unknown[]] => ({
    overdue: ["next_follow_up_at < ?", [iso(now)]],
    today: ["next_follow_up_at >= ? AND next_follow_up_at <= ?", [iso(startOfTodayLocal(now)), iso(endOfTodayLocal(now))]],
    week: ["next_follow_up_at >= ? AND next_follow_up_at < ?", [iso(now), iso(new Date(now.getTime() + 7 * 86_400_000))]],
    none: ["next_follow_up_at IS NULL", []],
  } as Record<string, [string, unknown[]]>)[v]));
  const size = parseSize(f.size);
  if (size?.min != null) { parts.push("size >= ?"); args.push(size.min); }
  if (size?.max != null) { parts.push("size <= ?"); args.push(size.max); }
  any((f.missing ?? []).map((v): [string, unknown[]] => ({
    site: [blank("site_location"), []], mailing: [blank("mailing_address"), []], name: [blank("name"), []],
  } as Record<string, [string, unknown[]]>)[v]));
  any((f.owner ?? []).map((v): [string, unknown[]] => (v === NO_OWNER ? ["owner_id IS NULL", []] : ["owner_id = ?", [v]])));
  return { parts, args };
}

export type LeadListRow = Lead;
export type Call = { id: number; outcome: string; note: string | null; follow_up_at: string | null; created_at: string; user_name: string | null };

function where(user: SessionUser, f: LeadFilters, now = new Date()): { sql: string; args: unknown[] } {
  const parts: string[] = [];
  const args: unknown[] = [];
  if (f.scope !== "all" || user.role !== "admin") { parts.push("owner_id = ?"); args.push(user.id); }
  if (f.status === "dnc") {
    parts.push("dnc = 1");
  } else if (f.status) {
    parts.push("status = ? AND dnc = 0");
    args.push(f.status);
  }
  if (f.region !== "any") { parts.push("region = ?"); args.push(f.region); }
  if (f.q) {
    const digits = f.q.replace(/\D/g, "");
    if (digits.length >= 4 && !/[a-z]/i.test(f.q)) {
      parts.push("(REPLACE(consumer_ref, ' ', '') LIKE ? OR REPLACE(REPLACE(phones, '-', ''), ' ', '') LIKE ?)");
      args.push(`%${digits}%`, `%${digits}%`);
    } else {
      parts.push("(name LIKE ? OR consumer_ref LIKE ?)");
      args.push(`%${f.q}%`, `%${f.q.toUpperCase()}%`);
    }
  }
  const extra = extraConditions(f, now);
  parts.push(...extra.parts);
  args.push(...extra.args);
  return { sql: parts.length ? `WHERE ${parts.join(" AND ")}` : "", args };
}

/** SQL for one page; the default order matches the recent-lead indexes. */
export function listSql(user: SessionUser, f: LeadFilters, now = new Date()): { sql: string; args: unknown[] } {
  const w = where(user, f, now);
  const sort = f.sort ?? DEFAULT_LEAD_SORT;
  const direction = (f.direction ?? defaultLeadDirection(sort)) === "asc" ? "ASC" : "DESC";
  const order = `${SORT_SQL[sort]} ${direction}${sort === "updated_at" ? "" : " NULLS LAST"}, id DESC`;
  return {
    sql: `SELECT leads.* FROM leads ${w.sql} ORDER BY ${order} LIMIT ? OFFSET ?`,
    args: [...w.args, PAGE_SIZE, (f.page - 1) * PAGE_SIZE],
  };
}

export async function listLeads(user: SessionUser, f: LeadFilters, now = new Date()): Promise<{ rows: LeadListRow[]; total: number; hasMore: boolean }> {
  const q = listSql(user, f, now);
  const w = where(user, f, now);
  const [page, count] = await db().batch([
    q,
    { sql: `SELECT COUNT(*) AS total FROM leads ${w.sql}`, args: w.args },
  ], "deferred");
  const total = Number(count.rows[0].total);
  const rows = page.rows.map((row: Record<string, unknown>): LeadListRow => toLead(row));
  return { rows, total, hasMore: f.page * PAGE_SIZE < total };
}

/** A lead with its call history. Callers see only their own leads (pull, don't browse). */
export async function getLead(user: SessionUser, id: number) {
  const row = await db().get(
    `SELECT * FROM leads WHERE id = ? ${user.role === "admin" ? "" : "AND owner_id = ?"}`,
    user.role === "admin" ? [id] : [id, user.id],
  );
  if (!row) return null;
  const calls = await db().all(`SELECT c.id, c.outcome, c.note, c.follow_up_at, c.created_at, u.name AS user_name
                FROM calls c LEFT JOIN user u ON u.id = c.user_id WHERE c.lead_id = ? ORDER BY c.created_at DESC LIMIT 50`, [id]);
  return { lead: toLead(row), calls: calls as Call[] };
}
