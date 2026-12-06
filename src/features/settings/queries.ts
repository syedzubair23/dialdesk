import "server-only";
import { db } from "@/lib/db";
import { localDate } from "@/lib/dates";
import type { SessionUser } from "@/lib/guard-core";
import type { Result } from "@/lib/result";
import { slotTimeError, type SlotInput } from "./schema";
import { DEFAULT_SETTINGS, fieldSchemas, type Settings } from "./settings";

export type Slot = { id: number; label: string; start_time: string; end_time: string; sort: number; active: boolean };

const KEYS = Object.keys(fieldSchemas) as (keyof Settings)[];

/** Every key is read on its own: a missing or corrupt value falls back to that key's default. */
export async function getSettings(): Promise<Settings> {
  const rows = await db().all("SELECT key, value FROM settings");
  const stored = new Map(rows.map((r) => [String(r.key), String(r.value)]));
  const out: Record<string, unknown> = { ...DEFAULT_SETTINGS };
  for (const key of KEYS) {
    const raw = stored.get(key);
    if (raw === undefined) continue;
    try {
      const parsed = fieldSchemas[key].safeParse(JSON.parse(raw));
      if (parsed.success) out[key] = parsed.data;
    } catch {
      // corrupt JSON: keep the default
    }
  }
  return out as Settings;
}

export async function saveSettings(patch: Partial<Settings>): Promise<void> {
  const statements = KEYS.filter((k) => patch[k] !== undefined).map((k) => ({
    sql: "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
    args: [k, JSON.stringify(patch[k])],
  }));
  if (statements.length) await db().batch(statements, "immediate");
}

export async function listSlots(opts: { includeInactive?: boolean } = {}): Promise<Slot[]> {
  const rows = await db().all(`SELECT id, label, start_time, end_time, sort, active FROM slots
    ${opts.includeInactive ? "" : "WHERE active = 1"} ORDER BY sort, id`);
  return rows.map((r) => ({ id: Number(r.id), label: String(r.label), start_time: String(r.start_time),
    end_time: String(r.end_time), sort: Number(r.sort), active: Number(r.active) === 1 }));
}

const MAX_ACTIVE = 6;
// Open jobs using this slot as their time window: backlog ones, and assigned ones from today on.
const IN_WINDOW = "slot_id = ? AND (status = 'backlog' OR (status = 'assigned' AND scheduled_date >= ?))";

/** Create a slot, or edit one in place (slots have no version: last write wins). Never deletes. */
export async function saveSlot(user: SessionUser, input: SlotInput, now = new Date()): Promise<Result & { returnedJobs?: number }> {
  const timeError = slotTimeError(input.start_time, input.end_time);
  if (timeError) return { ok: false, error: timeError };
  const label = input.label.trim();
  const all = await listSlots({ includeInactive: true });
  const current = input.id === undefined ? undefined : all.find((s) => s.id === input.id);
  if (input.id !== undefined && !current) return { ok: false, error: "That slot no longer exists" };
  if (all.some((s) => s.id !== input.id && s.label.trim().toLowerCase() === label.toLowerCase())) {
    return { ok: false, error: "A slot with this name exists" };
  }
  const othersOn = all.filter((s) => s.active && s.id !== input.id).length;
  if (input.active && othersOn >= MAX_ACTIVE) return { ok: false, error: "At most 6 slots can be on" };
  if (!input.active && othersOn === 0) return { ok: false, error: "Keep at least one slot on" };
  if (!current) {
    const sort = Math.max(0, ...all.map((s) => s.sort)) + 1;
    await db().run("INSERT INTO slots (label, start_time, end_time, sort, active) VALUES (?,?,?,?,?)",
      [label, input.start_time, input.end_time, sort, Number(input.active)]);
    return { ok: true, returnedJobs: 0 };
  }
  const edit = { sql: "UPDATE slots SET label = ?, start_time = ?, end_time = ?, active = ? WHERE id = ?",
    args: [label, input.start_time, input.end_time, Number(input.active), current.id] };
  if (input.active || !current.active) {
    await db().batch([edit], "immediate");
    return { ok: true, returnedJobs: 0 };
  }
  // Jobs leave the window, not the calendar: times, crews and statuses stay; each change is logged and versioned.
  const at = now.toISOString();
  const args = [current.id, localDate(now)];
  await db().batch([
    { sql: `INSERT INTO job_events (job_id, user_id, kind, detail, created_at)
             SELECT id, ?, 'rescheduled', json_object('reason', 'slot_off', 'slotId', slot_id,
               'from', json_object('date', scheduled_date, 'slotId', slot_id), 'to', json_object('date', scheduled_date)), ?
             FROM jobs WHERE ${IN_WINDOW}`, args: [user.id, at, ...args] },
    { sql: `UPDATE jobs SET slot_id = NULL, version = version + 1, updated_at = ? WHERE ${IN_WINDOW}`, args: [at, ...args] },
    edit,
  ], "immediate");
  return { ok: true, returnedJobs: 0 };
}
