import { beforeEach, describe, expect, it } from "vitest";
import { hasTestDb } from "../db-env";
import { resetLeads, testDb } from "../fixtures/leads";
import { addJob, addWorker, resetService } from "../fixtures/service";
import { createWorker, getWorker, listWorkers, setWorkerActive, updateWorker } from "@/features/workers/queries";

const NOW = new Date("2026-11-30T05:00:00Z");
const admin = { id: "admin1", name: "A", email: "a@x.pk", role: "admin" as const };
const STALE = "This changed. Reload to see the latest.";
const input = { name: "Bilal", phone: "0301-5550001", id_number: "", area: "Gulberg", region: null as string | null, dailyRate: 1500, notes: "",
  slots: [{ weekday: 1, slotId: 1 }, { weekday: 2, slotId: 2 }] };

describe.skipIf(!hasTestDb)("workers queries", () => {
  let leadId: number;
  beforeEach(async () => {
    leadId = (await resetLeads([{ key: "a" }])).a;
    await resetService();
  });

  it("create and list round-trip with slots", async () => {
    const r = await createWorker(admin, input, NOW);
    expect(r.ok).toBe(true);
    const list = await listWorkers();
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ name: "Bilal", phone: "0301-5550001", area: "Gulberg", daily_rate: 1500, active: true, version: 0 });
    expect(list[0].slots).toEqual(expect.arrayContaining(input.slots));
    expect(list[0].slots).toHaveLength(2);
    expect((await getWorker(list[0].id))?.name).toBe("Bilal");
  });

  it("region round-trips on create and update, and null clears it", async () => {
    const created = await createWorker(admin, { ...input, region: "LESCO" }, NOW);
    const id = created.ok ? created.id : 0;
    expect((await getWorker(id))?.region).toBe("LESCO");
    expect(await updateWorker(admin, id, 0, { ...input, region: "FESCO" }, NOW)).toEqual({ ok: true });
    expect((await getWorker(id))?.region).toBe("FESCO");
    expect(await updateWorker(admin, id, 1, input, new Date("2026-11-30T06:00:00Z"))).toEqual({ ok: true });
    expect((await getWorker(id))?.region).toBeNull();
  });

  it("listWorkers({ region }) filters, alone and with active", async () => {
    await addWorker({ name: "Lahori", region: "LESCO" });
    await addWorker({ name: "Old", region: "LESCO", active: 0, phone: "0302-1111111" });
    await addWorker({ name: "Faisal", region: "FESCO", phone: "0303-1111111" });
    await addWorker({ name: "Nowhere", phone: "0304-1111111" });
    expect((await listWorkers({ region: "LESCO" })).map((w) => w.name)).toEqual(["Lahori", "Old"]);
    expect((await listWorkers({ region: "LESCO", active: true })).map((w) => w.name)).toEqual(["Lahori"]);
    expect(await listWorkers({ region: "IESCO" })).toEqual([]);
    expect(await listWorkers()).toHaveLength(4);
  });

  it("lists active first then by name; filters by active", async () => {
    await addWorker({ name: "Zed" });
    await addWorker({ name: "Amir", active: 0, phone: "0302-1111111" });
    await addWorker({ name: "Bob", phone: "0303-1111111" });
    expect((await listWorkers()).map((w) => w.name)).toEqual(["Bob", "Zed", "Amir"]);
    expect((await listWorkers({ active: true })).map((w) => w.name)).toEqual(["Bob", "Zed"]);
  });

  it("refuses a duplicate active phone, allows an inactive worker's phone", async () => {
    await addWorker({ phone: "0301-5550001" });
    expect(await createWorker(admin, { ...input, phone: "03015550001" }, NOW)).toEqual({ ok: false, error: "Another worker has this phone number" });
    await testDb().run("UPDATE workers SET active = 0");
    expect((await createWorker(admin, input, NOW)).ok).toBe(true);
  });

  it("update replaces slots and bumps version; stale version refused", async () => {
    const id = await addWorker({ slots: [{ weekday: 3, slotId: 1 }] });
    expect(await updateWorker(admin, id, 0, input, NOW)).toEqual({ ok: true });
    const w = await getWorker(id);
    expect(w?.version).toBe(1);
    expect(w?.slots).toHaveLength(2);
    expect(w?.slots).not.toContainEqual({ weekday: 3, slotId: 1 });
    expect(await updateWorker(admin, id, 0, input, new Date("2026-11-30T06:00:00Z"))).toEqual({ ok: false, error: STALE });
    expect((await getWorker(id))?.slots).toHaveLength(2);
  });

  it("deactivate returns future lead jobs, drops helper rows, writes events, spares past jobs", async () => {
    const w = await addWorker({ name: "Lead" });
    const other = await addWorker({ name: "Other", phone: "0302-2222222" });
    const link = (j: number, wid: number, role: string) => testDb().run("INSERT INTO job_workers (job_id, worker_id, role) VALUES (?,?,?)", [j, wid, role]);
    const f1 = await addJob({ lead_id: leadId, status: "assigned", lead_worker_id: w, scheduled_date: "2026-12-01", slot_id: 1 });
    const f2 = await addJob({ lead_id: leadId, status: "assigned", lead_worker_id: w, scheduled_date: "2026-11-30", slot_id: 2 });
    const h = await addJob({ lead_id: leadId, status: "assigned", lead_worker_id: other, scheduled_date: "2026-12-02", slot_id: 1 });
    const past = await addJob({ lead_id: leadId, status: "assigned", lead_worker_id: w, scheduled_date: "2026-11-29", slot_id: 1 });
    await link(f1, w, "lead"); await link(f1, other, "helper"); await link(f2, w, "lead");
    await link(h, other, "lead"); await link(h, w, "helper"); await link(past, w, "lead");

    expect(await setWorkerActive(admin, w, 0, false, NOW)).toEqual({ ok: true, returnedJobs: 2 });
    const job = (id: number) => testDb().get("SELECT * FROM jobs WHERE id = ?", [id]);
    for (const id of [f1, f2]) {
      const j = await job(id);
      expect([j.status, j.lead_worker_id, j.version]).toEqual(["backlog", null, 1]);
      expect(await testDb().all("SELECT * FROM job_workers WHERE job_id = ?", [id])).toEqual([]);
    }
    expect((await job(f1)).slot_id).toBe(1);
    expect(await testDb().all("SELECT worker_id FROM job_workers WHERE job_id = ?", [h])).toEqual([{ worker_id: other }]);
    expect((await job(h)).version).toBe(1);
    const p = await job(past);
    expect([p.status, p.lead_worker_id, p.version]).toEqual(["assigned", w, 0]);
    expect(await testDb().all("SELECT 1 FROM job_workers WHERE job_id = ?", [past])).toHaveLength(1);
    const ev = await testDb().all("SELECT job_id, user_id, kind, detail FROM job_events ORDER BY job_id");
    expect(ev).toHaveLength(3);
    expect(ev.every((e) => e.kind === "unassigned" && e.user_id === "admin1")).toBe(true);
    expect(JSON.parse(String(ev[0].detail))).toEqual({ reason: "worker_deactivated", workerId: w });
    expect((await getWorker(w))?.active).toBe(false);
  });

  it("deactivate with a stale version changes nothing", async () => {
    const w = await addWorker({ name: "Lead" });
    const other = await addWorker({ name: "Other", phone: "0302-2222222" });
    const link = (j: number, wid: number, role: string) => testDb().run("INSERT INTO job_workers (job_id, worker_id, role) VALUES (?,?,?)", [j, wid, role]);
    const lead = await addJob({ lead_id: leadId, status: "assigned", lead_worker_id: w, scheduled_date: "2026-12-01", slot_id: 1 });
    const helped = await addJob({ lead_id: leadId, status: "assigned", lead_worker_id: other, scheduled_date: "2026-12-02", slot_id: 1 });
    await link(lead, w, "lead"); await link(helped, other, "lead"); await link(helped, w, "helper");

    expect(await setWorkerActive(admin, w, 7, false, NOW)).toEqual({ ok: false, error: STALE });
    const j = await testDb().get("SELECT status, lead_worker_id, version FROM jobs WHERE id = ?", [lead]);
    expect([j.status, j.lead_worker_id, j.version]).toEqual(["assigned", w, 0]);
    expect(await testDb().all("SELECT 1 FROM job_events")).toHaveLength(0);
    expect(await testDb().all("SELECT 1 FROM job_workers WHERE job_id = ? AND worker_id = ?", [helped, w])).toHaveLength(1);
    expect((await testDb().get("SELECT version FROM jobs WHERE id = ?", [helped])).version).toBe(0);
    expect((await getWorker(w))?.active).toBe(true);
  });

  it("reactivate leaves jobs alone; stale refused; duplicate phone blocks reactivation", async () => {
    const w = await addWorker({ active: 0 });
    expect(await setWorkerActive(admin, w, 5, true, NOW)).toEqual({ ok: false, error: STALE });
    await addWorker({ name: "Twin", phone: "0300-1234567" });
    expect(await setWorkerActive(admin, w, 0, true, NOW)).toEqual({ ok: false, error: "Another worker has this phone number" });
    await testDb().run("UPDATE workers SET active = 0 WHERE name = 'Twin'");
    expect(await setWorkerActive(admin, w, 0, true, NOW)).toEqual({ ok: true, returnedJobs: 0 });
    expect((await getWorker(w))?.active).toBe(true);
  });
});
