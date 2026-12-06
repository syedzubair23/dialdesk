import config from "@config";
import { addDays, localDate } from "@/lib/dates";
import { localNowHHMM } from "@/lib/time";
import { dayDate } from "@/features/jobs/slip";

type Stmt = { sql: string; args: (string | number | null)[] };
export type SweepClient = {
  execute(stmt: Stmt): Promise<{ rows: Record<string, unknown>[] }>;
  batch(stmts: Stmt[], mode: "write"): Promise<unknown>;
};

const RETENTION_DAYS = 30;
const LEAD_NAME = "COALESCE(l.name, 'Lead ' || l.id)";
const INSERT = `INSERT OR IGNORE INTO notifications (user_id, kind, title, href, dedupe_key, created_at)
  SELECT id, ?, ?, ?, ?, ? FROM user WHERE role = 'admin' AND COALESCE(banned, 0) = 0`;
const { noun, plural } = config.service;

export const SWEEP_KINDS = ["unassigned_soon", "overdue", "dnc_open_job"] as const;
export type SweepKind = (typeof SWEEP_KINDS)[number];
export type SweepPrefs = { kinds: Record<SweepKind, boolean>; hour: number; lastRun: { at: string; counts: Record<string, number> } | null };

/** Reads the Settings page's choices straight from the settings table (defaults: every kind on, from 07:00). */
export async function readSweepPrefs(client: SweepClient): Promise<SweepPrefs> {
  const rows = (await client.execute({ sql: "SELECT key, value FROM settings WHERE key IN ('notifyKinds', 'notifyHour', 'sweep_last_run')", args: [] })).rows;
  const get = (key: string) => { try { const r = rows.find((x) => x.key === key); return r ? JSON.parse(String(r.value)) : undefined; } catch { return undefined; } };
  const kinds = get("notifyKinds");
  const hour = get("notifyHour");
  const last = get("sweep_last_run");
  return {
    kinds: Object.fromEntries(SWEEP_KINDS.map((k) => [k, kinds?.[k] !== false])) as Record<SweepKind, boolean>,
    hour: Number.isInteger(hour) && hour >= 0 && hour <= 23 ? hour : 7,
    lastRun: last && typeof last.at === "string" ? last : null,
  };
}

/**
 * The daily time-based notifications for admins: unassigned jobs due today or tomorrow, overdue jobs, and do-not-call
 * leads that still have an open job. Every row has a dedupe key, so running it twice adds nothing. Also prunes old rows.
 * Kinds switched off under Settings → Daily notifications are skipped. It runs once a day on its own (sweepIfDue, from the
 * first admin page load after the chosen hour), and also from `npm run notify`, the /api/cron/notify route, or Run now.
 */
export async function runSweep(client: SweepClient, now = new Date()): Promise<Record<string, number>> {
  const { kinds } = await readSweepPrefs(client);
  const at = now.toISOString();
  const today = localDate(now);
  const tomorrow = addDays(today, 1);
  const stmts: Stmt[] = [];
  const add = (kind: string, title: string, href: string | null, key: string) => stmts.push({ sql: INSERT, args: [kind, title, href, key, at] });
  const counts: Record<string, number> = { unassigned_soon: 0, overdue: 0, dnc_open_job: 0 };

  const soon = !kinds.unassigned_soon ? 0 : Number((await client.execute({
    sql: "SELECT COUNT(*) AS n FROM jobs WHERE status = 'backlog' AND scheduled_date IN (?, ?)", args: [today, tomorrow] })).rows[0]?.n ?? 0);
  if (soon > 0) {
    add("unassigned_soon", `${soon === 1 ? `1 ${noun}` : `${soon} ${plural}`} today or tomorrow ${soon === 1 ? "has" : "have"} no worker yet`,
      `/admin/schedule?date=${tomorrow}`, `unassigned_soon:${today}`);
    counts.unassigned_soon = 1;
  }

  // Once per job and date, so a rescheduled job that slips again is flagged again.
  const overdue = !kinds.overdue ? { rows: [] } : await client.execute({
    sql: `SELECT j.id, j.scheduled_date, j.status, ${LEAD_NAME} AS lead FROM jobs j JOIN leads l ON l.id = j.lead_id
           WHERE j.scheduled_date < ? AND j.status IN ('assigned', 'backlog')`, args: [today] });
  for (const j of overdue.rows) {
    const tail = j.status === "assigned" ? "wasn't marked Done" : "was never assigned";
    add("overdue", `${j.lead}'s ${noun} on ${dayDate(String(j.scheduled_date))} ${tail}`, `/admin/schedule?job=${j.id}`,
      `overdue:${j.id}:${j.scheduled_date}`);
  }
  counts.overdue = overdue.rows.length;

  // Same key and wording as the call outcome's own notification, so the two never double up.
  const dnc = !kinds.dnc_open_job ? { rows: [] } : await client.execute({
    sql: `SELECT j.id, ${LEAD_NAME} AS lead FROM jobs j JOIN leads l ON l.id = j.lead_id
           WHERE l.dnc = 1 AND j.status IN ('backlog', 'assigned')`, args: [] });
  for (const j of dnc.rows) add("dnc_open_job", `${j.lead} is do-not-call but has an open job`, `/admin/schedule?job=${j.id}`, `dnc_open_job:${j.id}`);
  counts.dnc_open_job = dnc.rows.length;

  stmts.push({ sql: "DELETE FROM notifications WHERE created_at < ?", args: [new Date(now.getTime() - RETENTION_DAYS * 86_400_000).toISOString()] });
  stmts.push({ sql: `INSERT INTO settings (key, value) VALUES ('sweep_last_run', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    args: [JSON.stringify({ at, counts })] });
  await client.batch(stmts, "write");
  return counts;
}

/**
 * Runs the sweep once a day without any cron: the first admin page load at or after the chosen hour claims today
 * (one conditional write, so two admins at once can't both run it) and sweeps. Returns null when there is nothing to do.
 */
export async function sweepIfDue(client: SweepClient, now = new Date()): Promise<Record<string, number> | null> {
  const { hour } = await readSweepPrefs(client);
  if (Number(localNowHHMM(now).slice(0, 2)) < hour) return null;
  const today = JSON.stringify(localDate(now));
  const claimed = await client.execute({
    sql: `INSERT INTO settings (key, value) VALUES ('sweep_claimed_day', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value
          WHERE settings.value < excluded.value RETURNING key`, args: [today] });
  return claimed.rows.length ? runSweep(client, now) : null;
}
