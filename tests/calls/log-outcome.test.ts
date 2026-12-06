import { beforeEach, describe, expect, it } from "vitest";
import { hasTestDb } from "../db-env";
import { resetLeads, testDb } from "../fixtures/leads";
import { addJob, addWorker, resetService } from "../fixtures/service";
import { recordOutcome } from "@/features/calls/queries";
import { claimNextLead } from "@/features/queue/queries";
import { rateLimit } from "@/lib/rate-limit";

const NOW = new Date("2026-11-29T10:00:00Z");
const caller = { id: "u1", name: "A", email: "a@x.pk", role: "caller" as const };
const lease = "2026-11-29T10:30:00.000Z";
const lead = async (id: number) => testDb().get("SELECT * FROM leads WHERE id = ?", [id]);

describe.skipIf(!hasTestDb)("recordOutcome", () => {
  let ids: Record<string, number>;
  beforeEach(async () => {
    ids = await resetLeads([
      { key: "mine", owner_id: "u1", lease_until: lease, phones: ["0300-1111111"] },
      { key: "twin", phones: ["0300-1111111"], score: 5 },
      { key: "theirs", owner_id: "u2", lease_until: lease },
    ]);
  });

  it("outcome clears lease and makes caller the owner", async () => {
    const r = await recordOutcome(caller, { leadId: ids.mine, version: 0, outcome: "not_interested" }, NOW);
    expect(r).toEqual({ ok: true });
    const row = await lead(ids.mine);
    expect([row.status, row.owner_id, row.lease_until, row.version]).toEqual(["not_interested", "u1", null, 1]);
    const calls = await testDb().all("SELECT outcome, user_id FROM calls WHERE lead_id = ?", [ids.mine]);
    expect(calls).toEqual([{ outcome: "not_interested", user_id: "u1" }]);
  });

  it("logOutcome rejects when lead is owned by another caller", async () => {
    const r = await recordOutcome(caller, { leadId: ids.theirs, version: 0, outcome: "no_answer" }, NOW);
    expect(r).toEqual({ ok: false, error: "This lead was taken by someone else" });
    expect((await testDb().all("SELECT 1 FROM calls"))).toHaveLength(0);
  });

  it("stale version is rejected with reload message", async () => {
    const r = await recordOutcome(caller, { leadId: ids.mine, version: 7, outcome: "no_answer" }, NOW);
    expect(r).toEqual({ ok: false, error: "This lead changed. Reload to see the latest." });
  });

  it("admin may log on any lead without taking it over", async () => {
    const admin = { ...caller, id: "a1", role: "admin" as const };
    expect(await recordOutcome(admin, { leadId: ids.theirs, version: 0, outcome: "interested", followUpAt: "2026-12-01T11:00" }, NOW)).toEqual({ ok: true });
    expect((await lead(ids.theirs)).owner_id).toBe("u2");
  });

  it("dnc does not spread through an installer's number shared by many leads", async () => {
    await testDb().run("INSERT INTO shared_phones (digits, lead_count) VALUES ('03001111111', 12)");
    await recordOutcome(caller, { leadId: ids.mine, version: 0, outcome: "dnc" }, NOW);
    expect((await lead(ids.mine)).dnc).toBe(1);
    expect((await lead(ids.twin)).dnc).toBe(0);
  });

  it("dnc hides lead from every caller, including leads sharing the phone", async () => {
    await recordOutcome(caller, { leadId: ids.mine, version: 0, outcome: "dnc" }, NOW);
    expect((await lead(ids.mine)).dnc).toBe(1);
    expect((await lead(ids.twin)).dnc).toBe(1);
    expect(await claimNextLead("u3", new Date("2026-11-29T11:00:00Z"), ["LESCO"])).not.toMatchObject({ lead_key: "twin" });
  });

  it("follow-up date is stored in UTC", async () => {
    await recordOutcome(caller, { leadId: ids.mine, version: 0, outcome: "call_back", followUpAt: "2026-12-01T11:00" }, NOW);
    expect((await lead(ids.mine)).next_follow_up_at).toBe("2026-12-01T06:00:00.000Z");
  });
});

describe.skipIf(!hasTestDb)("recordOutcome booked", () => {
  let id: number;
  const book = (date: string, version = 0, slotId?: number, at = NOW, time: { startTime?: string; durationMinutes?: number } = {}) =>
    recordOutcome(caller, { leadId: id, version, outcome: "booked", followUpAt: date, slotId, ...time }, at);
  const jobs = () => testDb().all("SELECT * FROM jobs WHERE lead_id = ? ORDER BY id", [id]);
  const events = () => testDb().all("SELECT kind, detail FROM job_events ORDER BY id");
  beforeEach(async () => {
    await resetService();
    id = (await resetLeads([{ key: "b", owner_id: "u1", lease_until: lease }])).b;
  });

  it("leaves no follow-up and creates one backlog job on the Karachi day", async () => {
    expect(await book("2026-12-01T23:30", 0, 2)).toEqual({ ok: true });
    expect((await lead(id)).next_follow_up_at).toBeNull();
    const [job, ...rest] = await jobs();
    expect(rest).toHaveLength(0);
    expect(job).toMatchObject({ scheduled_date: "2026-12-01", slot_id: 2, status: "backlog", source: "booking",
      created_by: "u1", price: null, confirmed_at: NOW.toISOString(), start_time: null });
    expect((await events()).map((e) => e.kind)).toEqual(["created"]);
  });

  it("a booked start time is stored on the backlog job; duration falls back to the default", async () => {
    expect(await book("2026-12-01T10:00", 0, undefined, NOW, { startTime: "10:30", durationMinutes: 60 })).toEqual({ ok: true });
    expect((await jobs())[0]).toMatchObject({ status: "backlog", start_time: "10:30", duration_minutes: 60 });
    const later = new Date("2026-11-29T11:00:00Z");
    expect(await book("2026-12-01T10:00", 1, undefined, later, { startTime: "14:00" })).toEqual({ ok: true });
    expect((await jobs())[0]).toMatchObject({ status: "backlog", start_time: "14:00", duration_minutes: 90 });
    const evs = await events();
    expect(JSON.parse(String(evs.at(-1)?.detail))).toEqual({ by: "caller",
      from: { date: "2026-12-01", slotId: null, startTime: "10:30" }, to: { date: "2026-12-01", slotId: null, startTime: "14:00" } });
  });

  it("a booking without a duration uses the default duration setting", async () => {
    await testDb().run("INSERT INTO settings (key, value) VALUES ('defaultDurationMinutes', '120')");
    expect(await book("2026-12-01T10:00")).toEqual({ ok: true });
    expect((await jobs())[0]).toMatchObject({ start_time: null, duration_minutes: 120 });
  });

  it("booking again moves the same job; an assigned one falls back to backlog", async () => {
    await book("2026-12-01T10:00", 0, 1);
    const w = await addWorker();
    const [job] = await jobs();
    await testDb().batch([
      { sql: "UPDATE jobs SET status = 'assigned', lead_worker_id = ?, start_time = '08:00' WHERE id = ?", args: [w, job.id] },
      { sql: "INSERT INTO job_workers (job_id, worker_id, role) VALUES (?, ?, 'lead')", args: [job.id, w] }], "immediate");
    const later = new Date("2026-11-29T11:00:00Z");
    expect(await book("2026-12-03T10:00", 1, undefined, later)).toEqual({ ok: true });
    const all = await jobs();
    expect(all).toHaveLength(1);
    expect(all[0]).toMatchObject({ id: job.id, scheduled_date: "2026-12-03", slot_id: 1, status: "backlog",
      lead_worker_id: null, start_time: null, confirmed_at: later.toISOString(), version: job.version + 1 });
    expect(await testDb().all("SELECT 1 FROM job_workers WHERE job_id = ?", [job.id])).toHaveLength(0);
    const evs = await events();
    expect(evs.map((e) => e.kind)).toEqual(["created", "rebooked"]);
    expect(JSON.parse(String(evs[1].detail))).toEqual({ by: "caller", from: { date: "2026-12-01", slotId: 1, startTime: "08:00" },
      to: { date: "2026-12-03", slotId: 1, startTime: null } });
  });

  it("the same date again only reconfirms: stays assigned, no event", async () => {
    const job = await addJob({ lead_id: id, scheduled_date: "2026-12-01", status: "assigned", source: "booking", start_time: "09:00" });
    expect(await book("2026-12-01T15:00")).toEqual({ ok: true });
    const later = new Date("2026-11-29T11:00:00Z");
    expect(await book("2026-12-01T15:00", 1, undefined, later, { startTime: "09:00", durationMinutes: 90 })).toEqual({ ok: true });
    const [row] = await jobs();
    expect(row).toMatchObject({ id: job, status: "assigned", start_time: "09:00", confirmed_at: later.toISOString() });
    expect(await events()).toHaveLength(0);
  });

  it("a rejected (stale) booking creates no job", async () => {
    expect((await book("2026-12-01T10:00", 9)).ok).toBe(false);
    expect(await jobs()).toHaveLength(0);
    expect(await events()).toHaveLength(0);
  });

  it("a stale booking leaves an existing job untouched", async () => {
    await addJob({ lead_id: id, scheduled_date: "2026-12-01", source: "booking" });
    await book("2026-12-05T10:00", 9);
    expect((await jobs())[0]).toMatchObject({ scheduled_date: "2026-12-01", confirmed_at: null });
  });

  it("a done job does not block a new booking", async () => {
    await addJob({ lead_id: id, status: "done", done_date: "2026-11-20" });
    await book("2026-12-01T10:00");
    expect((await jobs()).map((j) => j.status)).toEqual(["done", "backlog"]);
  });
});

describe.skipIf(!hasTestDb)("rateLimit", () => {
  it("61st action in a minute is refused", async () => {
    const key = `test:${Date.now()}`;
    const results: boolean[] = [];
    for (let i = 0; i < 61; i++) results.push(await rateLimit(key, 60, 60_000, NOW));
    expect(results.slice(0, 60).every(Boolean)).toBe(true);
    expect(results[60]).toBe(false);
    expect(await rateLimit(key, 60, 60_000, new Date(NOW.getTime() + 61_000))).toBe(true);
  });
});
