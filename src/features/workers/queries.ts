import "server-only";
import { db } from "@/lib/db";
import { localDate } from "@/lib/dates";
import type { SessionUser } from "@/lib/guard-core";
import type { Result } from "@/lib/result";
import type { WorkerInput } from "./schema";

export type Worker = { id: number; name: string; phone: string; id_number: string | null; area: string | null; region: string | null;
  daily_rate: number | null; notes: string | null; active: boolean; version: number;
  slots: { weekday: number; slotId: number }[] };

const STALE = "This changed. Reload to see the latest.";
const DUPLICATE = "Another worker has this phone number";
const digits = (s: string) => s.replace(/\D/g, "");

async function withSlots(rows: Record<string, unknown>[]): Promise<Worker[]> {
  if (rows.length === 0) return [];
  const slots = await db().all("SELECT worker_id, weekday, slot_id FROM worker_slots ORDER BY weekday, slot_id");
  return rows.map((r) => ({
    id: Number(r.id), name: String(r.name), phone: String(r.phone), id_number: (r.id_number as string | null) ?? null,
    area: (r.area as string | null) ?? null, region: (r.region as string | null) ?? null, daily_rate: r.daily_rate == null ? null : Number(r.daily_rate),
    notes: (r.notes as string | null) ?? null, active: Number(r.active) === 1, version: Number(r.version),
    slots: slots.filter((s) => Number(s.worker_id) === Number(r.id)).map((s) => ({ weekday: Number(s.weekday), slotId: Number(s.slot_id) })),
  }));
}

export async function listWorkers(opts: { active?: boolean; region?: string } = {}): Promise<Worker[]> {
  const where: string[] = [];
  const args: (string | number)[] = [];
  if (opts.active !== undefined) { where.push("active = ?"); args.push(Number(opts.active)); }
  if (opts.region) { where.push("region = ?"); args.push(opts.region); }
  const rows = await db().all(`SELECT * FROM workers ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY active DESC, name COLLATE NOCASE, id`, args);
  return withSlots(rows);
}

/** Id and name only, for pickers and labels that must not carry phone, CNIC, rate or notes. */
export async function listWorkerNames(): Promise<{ id: number; name: string }[]> {
  const rows = await db().all("SELECT id, name FROM workers ORDER BY active DESC, name COLLATE NOCASE, id");
  return rows.map((r) => ({ id: Number(r.id), name: String(r.name) }));
}

export async function getWorker(id: number): Promise<Worker | null> {
  return (await withSlots(await db().all("SELECT * FROM workers WHERE id = ?", [id])))[0] ?? null;
}

async function phoneTaken(phone: string, exceptId: number): Promise<boolean> {
  const rows = await db().all("SELECT phone FROM workers WHERE active = 1 AND id != ?", [exceptId]);
  return rows.some((r) => digits(String(r.phone)) === digits(phone));
}

export async function createWorker(user: SessionUser, input: WorkerInput, now = new Date()): Promise<{ ok: true; id: number } | { ok: false; error: string }> {
  void user;
  if (await phoneTaken(input.phone, 0)) return { ok: false, error: DUPLICATE };
  const at = now.toISOString();
  const mine = "(SELECT id FROM workers WHERE created_at = ? AND name = ? AND phone = ? ORDER BY id DESC LIMIT 1)";
  await db().batch([
    { sql: `INSERT INTO workers (name, phone, id_number, area, region, daily_rate, notes, active, created_at, updated_at) VALUES (?,?,?,?,?,?,?,1,?,?)`,
      args: [input.name, input.phone, input.id_number || null, input.area || null, input.region ?? null, input.dailyRate ?? null, input.notes || null, at, at] },
    ...input.slots.map((s) => ({ sql: `INSERT INTO worker_slots (worker_id, weekday, slot_id) SELECT ${mine}, ?, ?`,
      args: [at, input.name, input.phone, s.weekday, s.slotId] })),
  ], "immediate");
  const row = await db().get("SELECT id FROM workers WHERE created_at = ? AND name = ? AND phone = ? ORDER BY id DESC LIMIT 1", [at, input.name, input.phone]);
  return { ok: true, id: Number(row.id) };
}

// True only when this very batch bumped the worker (so later statements are skipped on a stale version).
const APPLIED = "EXISTS (SELECT 1 FROM workers WHERE id = ? AND version = ? AND updated_at = ?)";

export async function updateWorker(user: SessionUser, id: number, version: number, input: WorkerInput, now = new Date()): Promise<Result> {
  void user;
  if (await phoneTaken(input.phone, id)) return { ok: false, error: DUPLICATE };
  const at = now.toISOString();
  const guard = [id, version + 1, at];
  await db().batch([
    { sql: `UPDATE workers SET name = ?, phone = ?, id_number = ?, area = ?, region = ?, daily_rate = ?, notes = ?, version = version + 1, updated_at = ?
             WHERE id = ? AND version = ?`,
      args: [input.name, input.phone, input.id_number || null, input.area || null, input.region ?? null, input.dailyRate ?? null, input.notes || null, at, id, version] },
    { sql: `DELETE FROM worker_slots WHERE worker_id = ? AND ${APPLIED}`, args: [id, ...guard] },
    ...input.slots.map((s) => ({ sql: `INSERT INTO worker_slots (worker_id, weekday, slot_id) SELECT ?, ?, ? WHERE ${APPLIED}`,
      args: [id, s.weekday, s.slotId, ...guard] })),
  ], "immediate");
  return confirm(id, version + 1, at);
}

async function confirm(id: number, version: number, at: string): Promise<Result> {
  const row = await db().get("SELECT version, updated_at FROM workers WHERE id = ?", [id]);
  if (!row) return { ok: false, error: "This worker no longer exists" };
  return Number(row.version) === version && row.updated_at === at ? { ok: true } : { ok: false, error: STALE };
}

const FUTURE_LEAD = "SELECT id FROM jobs WHERE lead_worker_id = ? AND status = 'assigned' AND scheduled_date >= ?";
const FUTURE_HELPER = `SELECT jw.job_id FROM job_workers jw JOIN jobs j ON j.id = jw.job_id
  WHERE jw.worker_id = ? AND jw.role = 'helper' AND j.status = 'assigned' AND j.scheduled_date >= ?`;
const EVENT = `INSERT INTO job_events (job_id, user_id, kind, detail, created_at)
  SELECT id, ?, 'unassigned', ?, ? FROM jobs WHERE id IN (%) AND ${APPLIED}`;

export async function setWorkerActive(user: SessionUser, id: number, version: number, active: boolean, now = new Date()): Promise<Result & { returnedJobs?: number }> {
  const at = now.toISOString();
  if (active) {
    const w = await db().get("SELECT phone FROM workers WHERE id = ?", [id]);
    if (w && (await phoneTaken(String(w.phone), id))) return { ok: false, error: DUPLICATE };
    await db().run("UPDATE workers SET active = 1, version = version + 1, updated_at = ? WHERE id = ? AND version = ?", [at, id, version]);
    const r = await confirm(id, version + 1, at);
    return r.ok ? { ok: true, returnedJobs: 0 } : r;
  }
  const today = localDate(now);
  const guard = [id, version + 1, at];
  const detail = JSON.stringify({ reason: "worker_deactivated", workerId: id });
  const ev = (sub: string) => ({ sql: EVENT.replace("%", sub), args: [user.id, detail, at, id, today, ...guard] });
  const lead = [id, today];
  await db().batch([
    { sql: "UPDATE workers SET active = 0, version = version + 1, updated_at = ? WHERE id = ? AND version = ?", args: [at, id, version] },
    ev(FUTURE_LEAD), ev(FUTURE_HELPER),
    { sql: `UPDATE jobs SET version = version + 1, updated_at = ? WHERE id IN (${FUTURE_HELPER}) AND ${APPLIED}`, args: [at, ...lead, ...guard] },
    { sql: `DELETE FROM job_workers WHERE worker_id = ? AND role = 'helper' AND job_id IN (SELECT id FROM jobs WHERE status = 'assigned' AND scheduled_date >= ?) AND ${APPLIED}`,
      args: [...lead, ...guard] },
    { sql: `DELETE FROM job_workers WHERE job_id IN (${FUTURE_LEAD}) AND ${APPLIED}`, args: [...lead, ...guard] },
    { sql: `UPDATE jobs SET status = 'backlog', lead_worker_id = NULL, version = version + 1, updated_at = ?
             WHERE id IN (${FUTURE_LEAD}) AND ${APPLIED}`, args: [at, ...lead, ...guard] },
  ], "immediate");
  const r = await confirm(id, version + 1, at);
  if (!r.ok) return r;
  const n = await db().get("SELECT COUNT(*) AS n FROM job_events WHERE kind = 'unassigned' AND created_at = ? AND json_extract(detail, '$.workerId') = ? AND job_id IN (SELECT id FROM jobs WHERE status = 'backlog')", [at, id]);
  return { ok: true, returnedJobs: Number(n.n) };
}
