import config from "@config";
import { addDays, localDate } from "@/lib/dates";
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

/**
 * The daily time-based notifications for admins: unassigned jobs due today or tomorrow, overdue jobs, and do-not-call
 * leads that still have an open job. Every row has a dedupe key, so running it twice adds nothing. Also prunes old rows.
 * Run it once a day: `npm run notify`, or the /api/cron/notify route (vercel.json schedules it on Vercel).
 */
export async function runSweep(client: SweepClient, now = new Date()): Promise<Record<string, number>> {
  const at = now.toISOString();
  const today = localDate(now);
  const tomorrow = addDays(today, 1);
  const stmts: Stmt[] = [];
  const add = (kind: string, title: string, href: string | null, key: string) => stmts.push({ sql: INSERT, args: [kind, title, href, key, at] });
  const counts: Record<string, number> = { unassigned_soon: 0, overdue: 0, dnc_open_job: 0 };

  const soon = Number((await client.execute({
    sql: "SELECT COUNT(*) AS n FROM jobs WHERE status = 'backlog' AND scheduled_date IN (?, ?)", args: [today, tomorrow] })).rows[0]?.n ?? 0);
  if (soon > 0) {
    add("unassigned_soon", `${soon === 1 ? `1 ${noun}` : `${soon} ${plural}`} today or tomorrow ${soon === 1 ? "has" : "have"} no worker yet`,
      `/admin/schedule?date=${tomorrow}`, `unassigned_soon:${today}`);
    counts.unassigned_soon = 1;
  }

  // Once per job and date, so a rescheduled job that slips again is flagged again.
  const overdue = await client.execute({
    sql: `SELECT j.id, j.scheduled_date, j.status, ${LEAD_NAME} AS lead FROM jobs j JOIN leads l ON l.id = j.lead_id
           WHERE j.scheduled_date < ? AND j.status IN ('assigned', 'backlog')`, args: [today] });
  for (const j of overdue.rows) {
    const tail = j.status === "assigned" ? "wasn't marked Done" : "was never assigned";
    add("overdue", `${j.lead}'s ${noun} on ${dayDate(String(j.scheduled_date))} ${tail}`, `/admin/schedule?job=${j.id}`,
      `overdue:${j.id}:${j.scheduled_date}`);
  }
  counts.overdue = overdue.rows.length;

  // Same key and wording as the call outcome's own notification, so the two never double up.
  const dnc = await client.execute({
    sql: `SELECT j.id, ${LEAD_NAME} AS lead FROM jobs j JOIN leads l ON l.id = j.lead_id
           WHERE l.dnc = 1 AND j.status IN ('backlog', 'assigned')`, args: [] });
  for (const j of dnc.rows) add("dnc_open_job", `${j.lead} is do-not-call but has an open job`, `/admin/schedule?job=${j.id}`, `dnc_open_job:${j.id}`);
  counts.dnc_open_job = dnc.rows.length;

  stmts.push({ sql: "DELETE FROM notifications WHERE created_at < ?", args: [new Date(now.getTime() - RETENTION_DAYS * 86_400_000).toISOString()] });
  await client.batch(stmts, "write");
  return counts;
}
