import { beforeEach, describe, expect, it } from "vitest";
import { hasTestDb } from "../db-env";
import { resetLeads, testDb } from "../fixtures/leads";
import { addJob, addPlan, resetService } from "../fixtures/service";
import { recordOutcome } from "@/features/calls/queries";

const NOW = new Date("2026-11-29T10:00:00Z");
const caller = { id: "u1", name: "A", email: "a@x.pk", role: "caller" as const };
const plan = async (id: number) => testDb().get("SELECT * FROM service_plans WHERE lead_id = ?", [id]);
const lead = async (id: number) => testDb().get("SELECT * FROM leads WHERE id = ?", [id]);

describe.skipIf(!hasTestDb)("call outcomes on planned leads", () => {
  let id: number;
  beforeEach(async () => {
    await resetService();
    id = (await resetLeads([{ key: "a", owner_id: "u1", status: "recurring" }])).a;
    await addPlan({ lead_id: id, next_due_date: "2026-12-10", interval_days: 90 });
  });
  const log = (outcome: string, followUpAt?: string) =>
    recordOutcome(caller, { leadId: id, version: 0, outcome, followUpAt } as never, NOW);

  it.each(["no_answer", "call_back", "interested"])("%s snoozes the plan to the follow-up date", async (o) => {
    expect(await log(o, "2026-12-03T11:00")).toEqual({ ok: true });
    const p = await plan(id);
    expect([p.snoozed_until, p.version]).toEqual(["2026-12-03", 1]);
  });

  it("a late-evening follow-up snoozes to its own Karachi date", async () => {
    await log("call_back", "2026-12-03T23:30");
    expect((await plan(id)).snoozed_until).toBe("2026-12-03");
  });

  it.each([["booked", "2026-12-12T09:00"], ["no_answer", undefined], ["call_back", "2026-12-03T11:00"],
    ["interested", "2026-12-03T11:00"], ["not_interested", undefined], ["wrong_number", undefined]])(
    "%s keeps a planned lead recurring", async (o, at) => {
      await log(o as string, at);
      expect((await lead(id)).status).toBe("recurring");
    });

  it("dnc leaves the status alone", async () => {
    await log("dnc");
    expect((await lead(id)).status).toBe("recurring");
  });

  it("without a plan the mapped status applies", async () => {
    await testDb().run("DELETE FROM service_plans WHERE lead_id = ?", [id]);
    await log("no_answer");
    expect((await lead(id)).status).toBe("contacted");
  });

  it("no_answer without a date snoozes to tomorrow", async () => {
    await log("no_answer");
    expect((await plan(id)).snoozed_until).toBe("2026-11-30");
  });

  it("booked clears the snooze and confirms the open plan job, no second job", async () => {
    await testDb().run("UPDATE service_plans SET snoozed_until = '2026-12-05' WHERE lead_id = ?", [id]);
    const job = await addJob({ lead_id: id, source: "plan", scheduled_date: "2026-12-10" });
    expect(await log("booked", "2026-12-12T09:00")).toEqual({ ok: true });
    expect((await plan(id)).snoozed_until).toBeNull();
    const jobs = await testDb().all("SELECT id, scheduled_date, confirmed_at FROM jobs WHERE lead_id = ?", [id]);
    expect(jobs).toHaveLength(1);
    expect([jobs[0].id, jobs[0].scheduled_date, jobs[0].confirmed_at !== null]).toEqual([job, "2026-12-12", true]);
  });

  it("booked with no open job creates one", async () => {
    await log("booked", "2026-12-12T09:00");
    expect(await testDb().all("SELECT 1 FROM jobs WHERE lead_id = ?", [id])).toHaveLength(1);
  });

  it("not_interested skips a cycle, cancels the unconfirmed plan job and stays recurring", async () => {
    const job = await addJob({ lead_id: id, source: "plan", scheduled_date: "2026-12-10" });
    expect(await log("not_interested")).toEqual({ ok: true });
    const p = await plan(id);
    expect([p.next_due_date, p.snoozed_until, p.version]).toEqual(["2027-03-10", null, 1]);
    expect((await lead(id)).status).toBe("recurring");
    const j = await testDb().get("SELECT status, cancel_reason, cancel_note FROM jobs WHERE id = ?", [job]);
    expect([j.status, j.cancel_reason, j.cancel_note]).toEqual(["cancelled", "Customer cancelled", "Skipped this wash"]);
    const ev = await testDb().all("SELECT kind, detail FROM job_events WHERE job_id = ? AND kind = 'cancelled'", [job]);
    expect(ev).toHaveLength(1);
    expect(JSON.parse(String(ev[0].detail))).toEqual({ reason: "Customer cancelled", note: "Skipped this wash" });
  });

  it("not_interested keeps a confirmed plan job and uses today when the plan is overdue", async () => {
    await testDb().run("UPDATE service_plans SET next_due_date = '2026-11-01' WHERE lead_id = ?", [id]);
    const job = await addJob({ lead_id: id, source: "plan", confirmed_at: "2026-11-20T00:00:00.000Z" });
    await log("not_interested");
    expect((await plan(id)).next_due_date).toBe("2027-02-27");
    expect((await testDb().get("SELECT status FROM jobs WHERE id = ?", [job])).status).toBe("backlog");
  });

  it.each(["wrong_number", "dnc"])("%s leaves the plan untouched", async (o) => {
    await addJob({ lead_id: id, source: "plan" });
    await log(o);
    const p = await plan(id);
    expect([p.version, p.next_due_date, p.snoozed_until]).toEqual([0, "2026-12-10", null]);
    expect((await testDb().get("SELECT status FROM jobs WHERE lead_id = ?", [id])).status).toBe("backlog");
  });

  it("a stale lead version changes nothing on the plan", async () => {
    await recordOutcome(caller, { leadId: id, version: 9, outcome: "not_interested" } as never, NOW);
    expect((await plan(id)).version).toBe(0);
  });

  it("an inactive plan is ignored and the lead takes the mapped status", async () => {
    await testDb().run("UPDATE service_plans SET active = 0 WHERE lead_id = ?", [id]);
    await log("not_interested");
    expect((await lead(id)).status).toBe("not_interested");
    expect((await plan(id)).version).toBe(0);
  });
});
