import { beforeEach, describe, expect, it } from "vitest";
import { hasTestDb } from "../db-env";
import { resetLeads, testDb } from "../fixtures/leads";
import { addJob, addPlan, resetService } from "../fixtures/service";
import { getPlan, savePlan, snoozePlan, stopPlan } from "@/features/plans/queries";

const NOW = new Date("2026-11-30T05:00:00Z");
const LATER = new Date("2026-11-30T06:00:00Z");
const caller = { id: "c1", name: "C", email: "c@x.pk", role: "caller" as const };
const other = { id: "c2", name: "D", email: "d@x.pk", role: "caller" as const };
const admin = { id: "admin1", name: "A", email: "a@x.pk", role: "admin" as const };
const STALE = "This changed. Reload to see the latest.";
const base = { kind: "flexible" as const, intervalDays: 90, lastServiceDate: "2026-11-30" };

describe.skipIf(!hasTestDb)("plan queries", () => {
  let id: number;
  const lead = async () => (await testDb().get("SELECT status, version FROM leads WHERE id = ?", [id]))!;
  beforeEach(async () => {
    id = (await resetLeads([{ key: "a", owner_id: "c1", status: "booked" }])).a;
    await resetService();
  });

  it("creates a plan due one interval after the last wash and marks the lead recurring", async () => {
    expect(await savePlan(caller, { ...base, leadId: id, leadVersion: 0 }, NOW)).toEqual({ ok: true });
    expect(await getPlan(id)).toMatchObject({ next_due_date: "2027-02-28", active: true, version: 0, kind: "flexible", price: null });
    expect(await lead()).toMatchObject({ status: "recurring", version: 1 });
    expect((await testDb().all("SELECT id FROM jobs")).length).toBe(0);
  });

  it("refuses other callers, DNC leads, future dates and a missing lead", async () => {
    expect(await savePlan(other, { ...base, leadId: id, leadVersion: 0 }, NOW)).toEqual({ ok: false, error: "Only the lead's caller or an admin can change the plan" });
    expect(await savePlan(caller, { ...base, leadId: id, leadVersion: 0, lastServiceDate: "2026-12-01" }, NOW)).toEqual({ ok: false, error: "Last wash can't be in the future" });
    expect(await savePlan(caller, { ...base, leadId: 99999, leadVersion: 0 }, NOW)).toEqual({ ok: false, error: "This lead no longer exists" });
    await testDb().run("UPDATE leads SET dnc = 1 WHERE id = ?", [id]);
    expect(await savePlan(caller, { ...base, leadId: id, leadVersion: 0 }, NOW)).toEqual({ ok: false, error: "This customer is do-not-call" });
    expect(await getPlan(id)).toBeNull();
    expect(await savePlan(admin, { ...base, leadId: id, leadVersion: 0 }, NOW)).toMatchObject({ ok: false });
  });

  it("an admin may save a plan on any lead; a stale lead version changes nothing", async () => {
    expect(await savePlan(caller, { ...base, leadId: id, leadVersion: 5 }, NOW)).toEqual({ ok: false, error: STALE });
    expect(await getPlan(id)).toBeNull();
    expect((await lead()).version).toBe(0);
    expect(await savePlan(admin, { ...base, leadId: id, leadVersion: 0 }, NOW)).toEqual({ ok: true });
  });

  it("editing keeps next due unless interval or last wash changed; stale plan version is refused", async () => {
    await savePlan(caller, { ...base, leadId: id, leadVersion: 0 }, NOW);
    await testDb().run("UPDATE service_plans SET next_due_date = '2027-03-15' WHERE lead_id = ?", [id]);
    expect(await savePlan(caller, { ...base, leadId: id, leadVersion: 1, planVersion: 0, kind: "fixed", price: 3000 }, LATER)).toEqual({ ok: true });
    expect(await getPlan(id)).toMatchObject({ next_due_date: "2027-03-15", kind: "fixed", price: 3000, version: 1 });
    expect(await savePlan(caller, { ...base, leadId: id, leadVersion: 2, planVersion: 1, intervalDays: 30 }, NOW)).toEqual({ ok: true });
    expect((await getPlan(id))?.next_due_date).toBe("2026-12-30");
    expect(await savePlan(caller, { ...base, leadId: id, leadVersion: 3, planVersion: 0 }, NOW)).toEqual({ ok: false, error: STALE });
    expect(await savePlan(caller, { ...base, leadId: id, leadVersion: 3 }, NOW)).toEqual({ ok: false, error: STALE });
    expect((await lead()).version).toBe(3);
  });

  it("a fixed plan creates exactly one backlog job with a created event, even when saved twice", async () => {
    const fixed = { ...base, kind: "fixed" as const, price: 3500, lastServiceDate: "2026-06-01" };
    await savePlan(caller, { ...fixed, leadId: id, leadVersion: 0 }, NOW);
    await savePlan(caller, { ...fixed, leadId: id, leadVersion: 1, planVersion: 0 }, NOW);
    const jobs = await testDb().all("SELECT * FROM jobs WHERE lead_id = ?", [id]);
    expect(jobs).toHaveLength(1);
    expect(jobs[0]).toMatchObject({ status: "backlog", source: "plan", confirmed_at: null, price: 3500, scheduled_date: "2026-11-30", created_by: "c1" });
    const events = await testDb().all("SELECT kind, detail FROM job_events");
    expect(events).toEqual([expect.objectContaining({ kind: "created", detail: "{\"source\":\"plan\"}" })]);
  });

  it("a fixed plan does not add a job when one is already open, and dates a future due day", async () => {
    await addJob({ lead_id: id, status: "assigned" });
    await savePlan(caller, { ...base, kind: "fixed", leadId: id, leadVersion: 0 }, NOW);
    expect(await testDb().all("SELECT id FROM jobs")).toHaveLength(1);
    await testDb().run("DELETE FROM job_events");
    await testDb().run("DELETE FROM jobs");
    await savePlan(caller, { ...base, kind: "fixed", leadId: id, leadVersion: 1, planVersion: 0, intervalDays: 100 }, LATER);
    expect((await testDb().get("SELECT scheduled_date FROM jobs"))?.scheduled_date).toBe("2027-03-10");
  });

  it("stop deactivates, books the lead, and counts unconfirmed plan jobs without cancelling them", async () => {
    await savePlan(caller, { ...base, kind: "fixed", leadId: id, leadVersion: 0 }, NOW);
    expect(await stopPlan(other, { leadId: id, planVersion: 0, reason: "x" }, LATER)).toMatchObject({ ok: false });
    expect(await stopPlan(caller, { leadId: id, planVersion: 7, reason: "Moved" }, LATER)).toEqual({ ok: false, error: STALE });
    expect(await stopPlan(caller, { leadId: id, planVersion: 0, reason: " Moved house " }, LATER)).toEqual({ ok: true, openJobs: 1 });
    expect(await getPlan(id)).toMatchObject({ active: false, stopped_reason: "Moved house", version: 1 });
    expect(await lead()).toMatchObject({ status: "booked", version: 2 });
    expect((await testDb().get("SELECT status FROM jobs"))?.status).toBe("backlog");
  });

  it("editing an active plan keeps its snooze", async () => {
    await savePlan(caller, { ...base, leadId: id, leadVersion: 0 }, NOW);
    await testDb().run("UPDATE service_plans SET snoozed_until = '2026-12-20' WHERE lead_id = ?", [id]);
    expect(await savePlan(caller, { ...base, leadId: id, leadVersion: 1, planVersion: 0, price: 2000 }, LATER)).toEqual({ ok: true });
    expect((await getPlan(id))?.snoozed_until).toBe("2026-12-20");
  });

  it("reactivating clears stop and snooze fields", async () => {
    await savePlan(caller, { ...base, leadId: id, leadVersion: 0 }, NOW);
    await testDb().run("UPDATE service_plans SET snoozed_until = '2026-12-20' WHERE lead_id = ?", [id]);
    await stopPlan(caller, { leadId: id, planVersion: 0, reason: "Paused" }, LATER);
    expect(await savePlan(caller, { ...base, leadId: id, leadVersion: 2, planVersion: 1 }, new Date("2026-11-30T07:00:00Z"))).toEqual({ ok: true });
    expect(await getPlan(id)).toMatchObject({ active: true, stopped_reason: null, snoozed_until: null });
    expect((await lead()).status).toBe("recurring");
  });

  it("snooze sets the date within 6 months and refuses today, the past and too far", async () => {
    await addPlan({ lead_id: id });
    const call = (until: string, planVersion = 0) => snoozePlan(caller, { leadId: id, planVersion, until }, NOW);
    const msg = { ok: false, error: "Pick a date within 6 months" };
    expect(await call("2026-11-30")).toEqual(msg);
    expect(await call("2027-05-29")).toEqual({ ok: true });
    expect((await getPlan(id))?.snoozed_until).toBe("2027-05-29");
    expect(await call("2027-05-30", 1)).toEqual(msg);
    expect(await snoozePlan(caller, { leadId: id, planVersion: 0, until: "2026-12-31" }, LATER)).toEqual({ ok: false, error: STALE });
    expect(await snoozePlan(other, { leadId: id, planVersion: 1, until: "2026-12-31" }, NOW)).toMatchObject({ ok: false });
  });
});
