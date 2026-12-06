import { DESCRIPTIVE, ADD_PHONES, DROP_PHONES, INSERT_LEAD, REFRESH_SHARED, UPDATE_LEAD } from "./sql";
import { defaultScore, leadKey } from "./key";
import type { ImportRow } from "./parse";

type Stmt = { sql: string; args: (string | number | null)[] };
/** The libSQL "compat" client (createClient) or anything with the same two methods. */
export type ImportClient = {
  execute(stmt: Stmt): Promise<{ rows: Record<string, unknown>[] }>;
  batch(stmts: Stmt[], mode: "write"): Promise<unknown>;
};

export type ImportSummary = { inserted: number; updated: number; merged: number };

type Existing = Record<(typeof DESCRIPTIVE)[number] | "lead_key", unknown>;
const CHUNK = 200;

const str = (v: unknown) => (v == null ? null : String(v));
const num = (v: unknown) => (v == null ? null : Number(v));
const phonesOf = (v: unknown): string[] => { try { const p = JSON.parse(String(v ?? "[]")); return Array.isArray(p) ? p.map(String) : []; } catch { return []; } };
const minDate = (a: string | null, b: string | null) => (a && b ? (a < b ? a : b) : a ?? b);
const maxDate = (a: string | null, b: string | null) => (a && b ? (a > b ? a : b) : a ?? b);

/** Rows that share a key (the same lead twice in one file) become one: later values win, phones add up. */
function collapse(rows: ImportRow[]): Map<string, ImportRow> {
  const byKey = new Map<string, ImportRow>();
  for (const row of rows) {
    const key = leadKey(row);
    const prev = byKey.get(key);
    byKey.set(key, prev ? merge(prev, row) : row);
  }
  return byKey;
}

/** New values replace old ones only when present; phones are a union in first-seen order; dates widen. */
function merge(old: ImportRow, next: ImportRow): ImportRow {
  const pick = <K extends keyof ImportRow>(k: K) => next[k] ?? old[k];
  return {
    reference: pick("reference"), name: pick("name"), address: pick("address"), location: pick("location"), region: pick("region"),
    size: pick("size"), score: pick("score"), link: pick("link"), phones: [...new Set([...old.phones, ...next.phones])],
    firstSeen: minDate(old.firstSeen, next.firstSeen), lastSeen: maxDate(old.lastSeen, next.lastSeen),
  };
}

function fromDb(e: Existing): ImportRow {
  return {
    reference: str(e.consumer_ref), name: str(e.name), phones: phonesOf(e.phones), address: str(e.mailing_address),
    location: str(e.site_location), region: str(e.region), size: num(e.size), firstSeen: str(e.first_listed),
    lastSeen: str(e.last_listed), link: str(e.source_url), score: num(e.score),
  };
}

/** `score` is the file's own score for this row, or null to rank by size. */
function values(r: ImportRow, score: number | null): (string | number | null)[] {
  score ??= defaultScore(r.size);
  return [r.reference, r.name, JSON.stringify(r.phones), r.address, r.location, r.region, r.size, r.firstSeen, r.lastSeen, r.link, score];
}

/**
 * Upsert leads by their dedup key. Only descriptive columns change; a lead that is already being worked keeps its
 * status, owner and history. Each chunk is one write transaction, then the shared-number table is rebuilt once.
 */
export async function importLeads(client: ImportClient, rows: ImportRow[]): Promise<ImportSummary> {
  const byKey = collapse(rows);
  const keys = [...byKey.keys()];
  const summary: ImportSummary = { inserted: 0, updated: 0, merged: rows.length - keys.length };
  for (let i = 0; i < keys.length; i += CHUNK) {
    const chunk = keys.slice(i, i + CHUNK);
    const found = await client.execute({
      sql: `SELECT lead_key, ${DESCRIPTIVE.join(", ")} FROM leads WHERE lead_key IN (${chunk.map(() => "?").join(", ")})`, args: chunk });
    const existing = new Map(found.rows.map((r) => [String(r.lead_key), r as Existing]));
    const stmts: Stmt[] = [];
    for (const key of chunk) {
      const incoming = byKey.get(key)!;
      const old = existing.get(key);
      const lead = old ? merge(fromDb(old), incoming) : incoming;
      const v = values(lead, incoming.score);
      const phones = JSON.stringify(lead.phones);
      if (old) {
        stmts.push({ sql: UPDATE_LEAD, args: [...v, phones, phones, key] });
        summary.updated++;
      } else {
        stmts.push({ sql: INSERT_LEAD, args: [...v, key, phones] });
        summary.inserted++;
      }
      stmts.push({ sql: DROP_PHONES, args: [key] }, { sql: ADD_PHONES, args: [key] });
    }
    await client.batch(stmts, "write");
  }
  if (keys.length) await client.batch(REFRESH_SHARED.map((sql) => ({ sql, args: [] })), "write");
  return summary;
}

/** Tell every active admin how many new leads arrived (once per import day; a re-run the same day adds nothing). */
export async function notifyAdmins(client: ImportClient, inserted: number, now = new Date()): Promise<void> {
  if (inserted <= 0) return;
  const at = now.toISOString();
  const title = inserted === 1 ? "1 new lead imported" : `${inserted} new leads imported`;
  await client.execute({
    sql: `INSERT OR IGNORE INTO notifications (user_id, kind, title, href, dedupe_key, created_at)
          SELECT id, 'leads_imported', ?, '/leads?scope=all&region=any&status=new', ?, ? FROM user
           WHERE role = 'admin' AND COALESCE(banned, 0) = 0`,
    args: [title, `leads_imported:${at}`, at],
  });
}
