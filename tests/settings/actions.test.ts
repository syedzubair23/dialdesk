import { beforeEach, describe, expect, it, vi } from "vitest";
import { hasTestDb } from "../db-env";
import { resetLeads, testDb } from "../fixtures/leads";
import { addJob, addWorker, resetService } from "../fixtures/service";
import { listSlots, saveSlot } from "@/features/settings/queries";

const revalidatePath = vi.fn();
const saveSettings = vi.fn();
const saveSlotMock = vi.fn();
vi.mock("next/cache", () => ({ revalidatePath }));
vi.mock("@/lib/guard", () => ({ requireAdmin: async () => ({ id: "a1", name: "A", email: "a@x.pk", role: "admin" }) }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: async () => true }));

describe("settings actions", () => {
  beforeEach(() => { revalidatePath.mockClear(); saveSettings.mockReset(); saveSlotMock.mockReset(); });

  it("rejects cancelReasons without Other, accepts a valid patch", async () => {
    vi.resetModules();
    vi.doMock("@/features/settings/queries", () => ({ saveSettings, saveSlot: saveSlotMock }));
    const { updateSettings, upsertSlot } = await import("@/features/settings/actions");
    expect(await updateSettings({ cancelReasons: ["Weather"] })).toEqual({ ok: false, error: "Keep the Other reason" });
    expect(await updateSettings({ remindDaysBefore: 99 })).toEqual({ ok: false, error: "Check the settings" });
    expect(saveSettings).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(await updateSettings({ remindDaysBefore: 5 })).toEqual({ ok: true });
    expect(saveSettings).toHaveBeenCalledWith({ remindDaysBefore: 5 });
    expect(revalidatePath).toHaveBeenCalledTimes(1);
    expect(await upsertSlot({ label: "X", start_time: "9:00", end_time: "10:00", active: true }))
      .toEqual({ ok: false, error: "Use HH:MM (24-hour)" });
    expect(saveSlotMock).not.toHaveBeenCalled();
  });
});

const NOW = new Date("2026-11-30T05:00:00Z");
const admin = { id: "admin1", name: "A", email: "a@x.pk", role: "admin" as const };
const slot = (o: object = {}) => ({ label: "Evening", start_time: "17:30", end_time: "19:00", active: true, ...o });

describe.skipIf(!hasTestDb)("saveSlot", () => {
  let leadId: number;
  beforeEach(async () => {
    leadId = (await resetLeads([{ key: "a" }])).a;
    await resetService();
  });

  it("creates with next sort and edits in place", async () => {
    expect(await saveSlot(admin, slot())).toEqual({ ok: true, returnedJobs: 0 });
    const made = (await listSlots({ includeInactive: true })).find((s) => s.label === "Evening")!;
    expect(made.sort).toBe(3);
    expect(await saveSlot(admin, { ...slot({ label: "Late" }), id: made.id })).toMatchObject({ ok: true });
    expect((await listSlots()).map((s) => s.label)).toEqual(["Morning", "Afternoon", "Late"]);
  });

  it("refuses bad times, end <= start, duplicate names, unknown id", async () => {
    expect(await saveSlot(admin, slot({ start_time: "25:00" }))).toEqual({ ok: false, error: "Use HH:MM (24-hour)" });
    expect(await saveSlot(admin, slot({ end_time: "17:30" }))).toEqual({ ok: false, error: "End must be after start" });
    expect(await saveSlot(admin, slot({ label: " morning " }))).toEqual({ ok: false, error: "A slot with this name exists" });
    expect(await saveSlot(admin, { ...slot(), id: 999 })).toEqual({ ok: false, error: "That slot no longer exists" });
  });

  it("refuses a 7th active slot", async () => {
    for (let i = 3; i <= 6; i++) expect((await saveSlot(admin, slot({ label: `S${i}` }))).ok).toBe(true);
    expect(await saveSlot(admin, slot({ label: "S7" }))).toEqual({ ok: false, error: "At most 6 slots can be on" });
    expect(await saveSlot(admin, slot({ label: "S7", active: false }))).toMatchObject({ ok: true });
  });

  it("keeps at least one slot on", async () => {
    await saveSlot(admin, { ...slot({ label: "Afternoon", start_time: "13:00", end_time: "17:00", active: false }), id: 2 });
    const r = await saveSlot(admin, { ...slot({ label: "Morning", start_time: "08:00", end_time: "12:00", active: false }), id: 1 });
    expect(r).toEqual({ ok: false, error: "Keep at least one slot on" });
  });

  it("switching a slot off clears the window but keeps jobs on the calendar, with events", async () => {
    const w = await addWorker();
    const future = await addJob({ lead_id: leadId, scheduled_date: "2026-12-02", slot_id: 2, status: "assigned", lead_worker_id: w,
      start_time: "13:30", duration_minutes: 120 });
    const past = await addJob({ lead_id: leadId, scheduled_date: "2026-11-20", slot_id: 2, status: "assigned", lead_worker_id: w });
    const other = await addJob({ lead_id: leadId, scheduled_date: "2026-12-02", slot_id: 1, status: "assigned", lead_worker_id: w });
    const back = await addJob({ lead_id: leadId, scheduled_date: "2026-12-03", slot_id: 2, status: "backlog" });
    const db = testDb();
    await db.run("INSERT INTO job_workers (job_id, worker_id, role) VALUES (?,?,'lead')", [future, w]);
    const r = await saveSlot(admin, { ...slot({ label: "Afternoon", start_time: "13:00", end_time: "17:00", active: false }), id: 2 }, NOW);
    expect(r).toEqual({ ok: true, returnedJobs: 0 });
    expect(await db.get("SELECT status, slot_id, start_time, duration_minutes, lead_worker_id, version, updated_at FROM jobs WHERE id = ?", [future]))
      .toEqual({ status: "assigned", slot_id: null, start_time: "13:30", duration_minutes: 120, lead_worker_id: w, version: 1,
        updated_at: NOW.toISOString() });
    expect(Number((await db.get("SELECT COUNT(*) AS n FROM job_workers WHERE job_id = ?", [future])).n)).toBe(1);
    const ev = await db.all("SELECT job_id, kind, detail FROM job_events ORDER BY job_id");
    expect(ev).toHaveLength(2);
    expect(ev[0]).toMatchObject({ job_id: future, kind: "rescheduled" });
    expect(JSON.parse(String(ev[0].detail))).toEqual({ reason: "slot_off", slotId: 2, from: { date: "2026-12-02", slotId: 2 }, to: { date: "2026-12-02" } });
    expect(ev[1]).toMatchObject({ job_id: back, kind: "rescheduled" });
    expect(JSON.parse(String(ev[1].detail))).toEqual({ reason: "slot_off", slotId: 2, from: { date: "2026-12-03", slotId: 2 }, to: { date: "2026-12-03" } });
    expect((await db.get("SELECT slot_id, status FROM jobs WHERE id = ?", [past]))).toMatchObject({ slot_id: 2, status: "assigned" });
    expect((await db.get("SELECT slot_id, status FROM jobs WHERE id = ?", [other]))).toMatchObject({ slot_id: 1, status: "assigned" });
    // A backlog job losing its preferred slot is a change too: its version moves so an open dialog sees it is stale.
    expect((await db.get("SELECT slot_id, version, updated_at FROM jobs WHERE id = ?", [back])))
      .toEqual({ slot_id: null, version: 1, updated_at: NOW.toISOString() });
  });
});
