import { resetLeads, testDb } from "../fixtures/leads";
import { addWorker, resetService } from "../fixtures/service";

// 2026-11-30T05:00Z is 10:00 on Monday 2026-11-30 in Karachi.
export const NOW = new Date("2026-11-30T05:00:00Z");
export const TODAY = "2026-11-30";
export const TUESDAY = "2026-12-01";
export const SUNDAY = "2026-12-06";
export const admin = { id: "admin1", name: "A", email: "a@x.pk", role: "admin" as const };
export const STALE = "This changed. Reload to see the latest.";

const MON_TO_SAT = [1, 2, 3, 4, 5, 6].flatMap((weekday) => [{ weekday, slotId: 1 }, { weekday, slotId: 2 }]);

/** Two leads and three workers (Akram, Bilal, Kashif) who work Mon–Sat in both slots. */
export async function world() {
  const leads = await resetLeads([{ key: "a" }, { key: "b" }]);
  await resetService();
  const akram = await addWorker({ name: "Akram", phone: "0300-1111111", slots: MON_TO_SAT });
  const bilal = await addWorker({ name: "Bilal", phone: "0300-2222222", slots: MON_TO_SAT });
  const kashif = await addWorker({ name: "Kashif", phone: "0300-3333333", slots: MON_TO_SAT });
  return { leadA: leads.a, leadB: leads.b, akram, bilal, kashif };
}

export async function jobRow(id: number) {
  return testDb().get("SELECT * FROM jobs WHERE id = ?", [id]);
}

export async function crew(jobId: number) {
  const rows = await testDb().all("SELECT worker_id, role FROM job_workers WHERE job_id = ? ORDER BY role, worker_id", [jobId]);
  return rows.map((r) => ({ worker: Number(r.worker_id), role: String(r.role) }));
}

export async function events(jobId: number) {
  const rows = await testDb().all("SELECT kind, detail FROM job_events WHERE job_id = ? ORDER BY id", [jobId]);
  return rows.map((r) => ({ kind: String(r.kind), detail: JSON.parse(String(r.detail)) }));
}
