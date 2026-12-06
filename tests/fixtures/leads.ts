import { connect } from "@tursodatabase/serverless";
import { dbConfig } from "@/lib/db-config";
import { withStaleStreamRetry } from "@/lib/stale-stream";

// One shared connection: a new connection per call leaves a stream open on the server for each, and a local libSQL server
// answers 429 once too many pile up. Retried like the app's db() when an idle stream expires.
let conn: ReturnType<typeof connect> | undefined;
export const testDb = () => (conn ??= withStaleStreamRetry(connect(dbConfig("TURSO_TEST")!)));

type Fixture = { key: string; region?: string; score?: number; status?: string; dnc?: number; owner_id?: string | null;
  lease_until?: string | null; phones?: string[]; name?: string | null; size?: number | null; next_follow_up_at?: string | null };

/** What the importer maintains (0005_lead_phones.sql). */
export const INDEX_PHONES = `INSERT OR IGNORE INTO lead_phones (digits, lead_id)
  SELECT replace(replace(j.value, '-', ''), ' ', ''), l.id FROM leads l, json_each(l.phones) j`;

/** Replace every lead in the test DB with these fixtures; returns their ids by key. */
export async function resetLeads(rows: Fixture[]): Promise<Record<string, number>> {
  const db = testDb();
  await clearServiceTables();
  await db.batch(["DELETE FROM calls", "DELETE FROM lead_phones", "DELETE FROM leads", "DELETE FROM shared_phones"], "immediate");
  const ids: Record<string, number> = {};
  for (const [i, r] of rows.entries()) {
    const row = await db.get(
      `INSERT INTO leads (lead_key, name, phones, region, size, score, status, dnc, owner_id, lease_until, next_follow_up_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?) RETURNING id`,
      [r.key, r.name === undefined ? `Owner ${r.key}` : r.name, JSON.stringify(r.phones ?? [`0300-${String(i + 1).padStart(7, "0")}`]), r.region ?? "LESCO",
        r.size === undefined ? 10 : r.size, r.score ?? 1, r.status ?? "new", r.dnc ?? 0, r.owner_id ?? null,
        r.lease_until ?? null, r.next_follow_up_at ?? null],
    );
    ids[r.key] = Number(row.id);
  }
  await db.run(INDEX_PHONES);
  return ids;
}

/** Jobs and their children reference leads, so they go first; tables from later parts are cleared once they exist. */
async function clearServiceTables(): Promise<void> {
  const db = testDb();
  const existing = new Set((await db.all("SELECT name FROM sqlite_master WHERE type = 'table'")).map((r) => String(r.name)));
  const order = ["handovers", "payments", "service_plans", "job_events", "job_workers", "jobs", "notifications"].filter((t) => existing.has(t));
  if (order.length) await db.batch(order.map((t) => `DELETE FROM ${t}`), "immediate");
}
