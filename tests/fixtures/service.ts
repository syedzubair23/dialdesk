import { testDb } from "./leads";

export type WorkerFixture = { name: string; phone: string; id_number: string | null; area: string | null; region: string | null; daily_rate: number | null;
  notes: string | null; active: number; slots: { weekday: number; slotId: number }[] };
export type JobFixture = { lead_id: number; scheduled_date: string; slot_id: number | null; start_time: string | null; duration_minutes: number; status: string;
  lead_worker_id: number | null; helpers_needed: number; price: number | null; source: string; created_by: string;
  done_date: string | null; done_at: string | null; confirmed_at: string | null };

export type PlanFixture = { lead_id: number; kind: string; interval_days: number; price: number | null;
  last_service_date: string | null; next_due_date: string | null; active: number; snoozed_until: string | null; stopped_reason: string | null };

const NOW = "2026-11-30T00:00:00.000Z";
// Children first; later parts' tables are only cleared once their migration has created them.
const SERVICE_TABLES = ["handovers", "payments", "service_plans", "job_events", "job_workers", "jobs", "worker_slots", "workers", "settings"];

/** Empty every service table that exists and restore the two seeded slots. */
export async function resetService(): Promise<void> {
  const db = testDb();
  const existing = new Set((await db.all("SELECT name FROM sqlite_master WHERE type = 'table'")).map((r) => String(r.name)));
  const clear = SERVICE_TABLES.filter((t) => existing.has(t)).map((t) => `DELETE FROM ${t}`);
  await db.batch([...clear, "DELETE FROM slots",
    "INSERT INTO slots (id, label, start_time, end_time, sort) VALUES (1,'Morning','08:00','12:00',1),(2,'Afternoon','13:00','17:00',2)"], "immediate");
}

export async function addWorker(f: Partial<WorkerFixture> = {}): Promise<number> {
  const db = testDb();
  const row = await db.get(
    `INSERT INTO workers (name, phone, id_number, area, region, daily_rate, notes, active, created_at, updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?) RETURNING id`,
    [f.name ?? "Akram", f.phone ?? "0300-1234567", f.id_number ?? null, f.area ?? null, f.region ?? null, f.daily_rate ?? null, f.notes ?? null,
      f.active ?? 1, NOW, NOW]);
  const id = Number(row.id);
  for (const s of f.slots ?? []) {
    await db.run("INSERT INTO worker_slots (worker_id, weekday, slot_id) VALUES (?,?,?)", [id, s.weekday, s.slotId]);
  }
  return id;
}

export async function addJob(f: Partial<JobFixture> & { lead_id: number }): Promise<number> {
  const row = await testDb().get(
    `INSERT INTO jobs (lead_id, scheduled_date, slot_id, start_time, duration_minutes, status, lead_worker_id, helpers_needed, price, done_date, done_at,
       confirmed_at, source, created_by, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) RETURNING id`,
    [f.lead_id, f.scheduled_date ?? "2026-12-01", f.slot_id ?? null, f.start_time ?? null, f.duration_minutes ?? 90, f.status ?? "backlog", f.lead_worker_id ?? null,
      f.helpers_needed ?? 0, f.price ?? null, f.done_date ?? null, f.done_at ?? null, f.confirmed_at ?? null,
      f.source ?? "manual", f.created_by ?? "u1", NOW, NOW]);
  return Number(row.id);
}

export async function addPlan(f: Partial<PlanFixture> & { lead_id: number }): Promise<void> {
  await testDb().run(
    `INSERT INTO service_plans (lead_id, kind, interval_days, price, last_service_date, next_due_date, active, snoozed_until,
       stopped_reason, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
    [f.lead_id, f.kind ?? "flexible", f.interval_days ?? 90, f.price ?? null, f.last_service_date ?? null, f.next_due_date ?? null,
      f.active ?? 1, f.snoozed_until ?? null, f.stopped_reason ?? null, NOW, NOW]);
}

export type PaymentFixture = { lead_id: number; job_id: number | null; amount: number; method: string;
  collected_by_worker_id: number | null; received_date: string; note: string | null };

export async function addPayment(f: Partial<PaymentFixture> & { lead_id: number; amount: number }): Promise<void> {
  await testDb().run(
    `INSERT INTO payments (job_id, lead_id, amount, method, collected_by_worker_id, received_date, note, created_by, created_at)
     VALUES (?,?,?,?,?,?,?,?,?)`,
    [f.job_id ?? null, f.lead_id, f.amount, f.method ?? "cash", f.collected_by_worker_id ?? null, f.received_date ?? "2026-11-30",
      f.note ?? null, "u1", NOW]);
}

export async function addHandover(f: { worker_id: number; amount: number; note?: string | null; received_date?: string }): Promise<void> {
  await testDb().run(
    "INSERT INTO handovers (worker_id, amount, received_by, received_date, note, created_at) VALUES (?,?,?,?,?,?)",
    [f.worker_id, f.amount, "u1", f.received_date ?? "2026-11-30", f.note ?? null, NOW]);
}
