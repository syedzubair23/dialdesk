import { beforeEach, describe, expect, it } from "vitest";
import { hasTestDb } from "../db-env";
import { resetLeads, testDb } from "../fixtures/leads";
import { addJob, addPlan, resetService } from "../fixtures/service";
import { dueCount, dueItems } from "@/features/follow-ups/queries";
import type { SessionUser } from "@/lib/guard-core";

const NOW = new Date("2026-11-29T10:00:00Z"); // 15:00 Karachi, remindDays default 3
const caller = (id: string): SessionUser => ({ id, name: id, email: `${id}@x.pk`, role: "caller" });
const admin: SessionUser = { id: "admin1", name: "A", email: "a@x.pk", role: "admin" };
const keys = async (u: SessionUser, now = NOW) => (await dueItems(u, now)).mine.map((i) => `${i.lead.lead_key}:${i.reason}`);

describe.skipIf(!hasTestDb)("follow-ups", () => {
  beforeEach(async () => {
    await resetLeads([
      { key: "overdue", owner_id: "u1", status: "contacted", next_follow_up_at: "2026-11-27T06:00:00.000Z" },
      { key: "today", owner_id: "u1", status: "interested", next_follow_up_at: "2026-11-29T15:00:00.000Z" },
      { key: "tomorrow", owner_id: "u1", status: "contacted", next_follow_up_at: "2026-11-30T06:00:00.000Z" },
      { key: "someone-else", owner_id: "u2", status: "contacted", next_follow_up_at: "2026-11-28T06:00:00.000Z" },
      { key: "blocked", owner_id: "u1", status: "contacted", dnc: 1, next_follow_up_at: "2026-11-28T06:00:00.000Z" },
    ]);
    await resetService();
  });

  it("overdue and today are listed as call backs, tomorrow is not", async () => {
    expect(await keys(caller("u1"))).toEqual(["overdue:call_back", "today:call_back"]);
    expect(await keys(caller("u2"))).toEqual(["someone-else:call_back"]);
  });

  it('"today" uses Pakistan time at 23:30 UTC', async () => {
    expect(await dueCount(caller("u1"), new Date("2026-11-29T23:30:00Z"))).toBe(3);
    expect(await dueCount(caller("u1"), NOW)).toBe(2);
  });

  describe("wash reminders", () => {
    let id: number;
    beforeEach(async () => {
      id = (await resetLeads([{ key: "w", owner_id: "u1", status: "recurring" }])).w;
      await resetService();
    });

    it("service_due starts remindDays before the due date", async () => {
      await addPlan({ lead_id: id, next_due_date: "2026-12-02" });
      expect(await keys(caller("u1"))).toEqual(["w:service_due"]);
      expect(await keys(caller("u1"), new Date("2026-11-28T10:00:00Z"))).toEqual([]);
    });

    it("confirm_service starts remindDays before the unconfirmed plan job", async () => {
      await addPlan({ lead_id: id, next_due_date: "2026-12-02" });
      const job = await addJob({ lead_id: id, scheduled_date: "2026-12-02", source: "plan" });
      const items = (await dueItems(caller("u1"), NOW)).mine;
      expect(items.map((i) => [i.reason, i.due, i.jobId])).toEqual([["confirm_service", "2026-12-02", job]]);
      expect(await keys(caller("u1"), new Date("2026-11-28T10:00:00Z"))).toEqual([]);
    });

    it("a confirmed plan job or a non-plan open job removes the reminder", async () => {
      await addPlan({ lead_id: id, next_due_date: "2026-12-02" });
      await addJob({ lead_id: id, scheduled_date: "2026-12-02", source: "plan", confirmed_at: "2026-11-28T00:00:00.000Z" });
      expect(await keys(caller("u1"))).toEqual([]);
    });

    it("a call back wins over a wash reminder and the lead appears once", async () => {
      await addPlan({ lead_id: id, next_due_date: "2026-11-20" });
      await testDb().run("UPDATE leads SET next_follow_up_at = '2026-11-28T06:00:00.000Z' WHERE id = ?", [id]);
      expect(await keys(caller("u1"))).toEqual(["w:call_back"]);
    });

    it("confirm_service wins over service_due", async () => {
      await addPlan({ lead_id: id, next_due_date: "2026-11-20" });
      await addJob({ lead_id: id, scheduled_date: "2026-11-30", source: "plan" });
      expect(await keys(caller("u1"))).toEqual(["w:confirm_service"]);
    });

    it("dnc, inactive plans and other callers' leads are absent", async () => {
      await addPlan({ lead_id: id, next_due_date: "2026-11-20", active: 0 });
      expect(await keys(caller("u1"))).toEqual([]);
      await testDb().run("UPDATE service_plans SET active = 1");
      expect(await keys(caller("u2"))).toEqual([]);
      await testDb().run("UPDATE leads SET dnc = 1");
      expect(await keys(caller("u1"))).toEqual([]);
    });

    it("snoozed until tomorrow is absent today and back tomorrow", async () => {
      await addPlan({ lead_id: id, next_due_date: "2026-11-20", snoozed_until: "2026-11-30" });
      expect(await keys(caller("u1"))).toEqual([]);
      expect(await keys(caller("u1"), new Date("2026-11-30T10:00:00Z"))).toEqual(["w:service_due"]);
    });

    it("a banned owner's lead is unowned: admins see it, callers do not, and the count agrees", async () => {
      await testDb().run(`INSERT OR REPLACE INTO user (id, name, email, emailVerified, createdAt, updatedAt, banned)
        VALUES ('gone', 'Gone', 'gone@x.pk', 1, '2026-01-01', '2026-01-01', 1)`);
      await testDb().run("UPDATE leads SET owner_id = 'gone', next_follow_up_at = '2026-11-28T06:00:00.000Z' WHERE id = ?", [id]);
      await addPlan({ lead_id: id, next_due_date: "2026-11-20" });
      try {
        const a = await dueItems(admin, NOW);
        expect(a.mine).toEqual([]);
        expect(a.unowned.map((i) => [i.lead.lead_key, i.reason])).toEqual([["w", "service_due"]]);
        expect(await dueCount(admin, NOW)).toBe(1);
        expect(await dueItems(caller("u1"), NOW)).toEqual({ mine: [], unowned: [] });
        expect(await dueCount(caller("u1"), NOW)).toBe(0);
      } finally {
        await testDb().run("DELETE FROM user WHERE id = 'gone'");
      }
    });

    it("sorts overdue first across reasons, then by time and lead", async () => {
      const ids = await resetLeads([
        { key: "b", owner_id: "u1", next_follow_up_at: "2026-11-29T06:00:00.000Z" },
        { key: "c", owner_id: "u1", next_follow_up_at: "2026-11-29T04:00:00.000Z" },
        { key: "a", owner_id: "u1", status: "recurring" }]);
      await resetService();
      await addPlan({ lead_id: ids.a, next_due_date: "2026-11-25" });
      expect(await keys(caller("u1"))).toEqual(["a:service_due", "c:call_back", "b:call_back"]);
    });

    it("service_due is suppressed only by a live job on or after the due date", async () => {
      await addPlan({ lead_id: id, next_due_date: "2026-12-01" });
      await addJob({ lead_id: id, scheduled_date: "2026-11-20", source: "manual" });
      expect(await keys(caller("u1"))).toEqual(["w:service_due"]);
      const cancelled = await addJob({ lead_id: id, scheduled_date: "2026-12-05", source: "manual", status: "cancelled" });
      expect(await keys(caller("u1"))).toEqual(["w:service_due"]);
      await testDb().run("UPDATE jobs SET status = 'backlog' WHERE id = ?", [cancelled]);
      expect(await keys(caller("u1"))).toEqual([]);
    });

    it("a wrong-number lead with an active plan keeps its wash reminder", async () => {
      await testDb().run("UPDATE leads SET wrong_number = 1 WHERE id = ?", [id]);
      await addPlan({ lead_id: id, next_due_date: "2026-12-01" });
      expect(await keys(caller("u1"))).toEqual(["w:service_due"]);
    });
  });

  it("the SQL reminder window equals reminderStarts at month ends", async () => {
    const { reminderStarts } = await import("@/features/plans/rules");
    for (const [due, n] of [["2026-03-01", 3], ["2026-03-31", 30], ["2028-03-01", 1], ["2026-01-02", 3], ["2026-12-31", 0]] as const) {
      const row = await testDb().get("SELECT date(?, '-' || ? || ' days') AS d", [due, n]);
      expect(row.d).toBe(reminderStarts(due, n));
    }
  });
});
