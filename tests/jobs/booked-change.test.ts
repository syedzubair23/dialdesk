import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { hasTestDb } from "../db-env";
import { testDb } from "../fixtures/leads";
import { addJob } from "../fixtures/service";
import { NOW, admin, world } from "./world";
import { assignJob, cancelJob, rescheduleJob } from "@/features/jobs/queries";

const ids = ["ntf3-sana", "ntf3-bilal"];
const cleanup = () => testDb().batch(["DELETE FROM notifications WHERE user_id LIKE 'ntf3-%'",
  "UPDATE leads SET owner_id = NULL WHERE owner_id LIKE 'ntf3-%'", ...ids.map((id) => ({ sql: "DELETE FROM user WHERE id = ?", args: [id] }))], "immediate");
async function seedUsers() {
  await cleanup();
  await testDb().batch(ids.map((id) => ({
    sql: "INSERT INTO user (id, name, email, emailVerified, createdAt, updatedAt, role, banned) VALUES (?, ?, ?, 1, ?, ?, 'caller', 0)",
    args: [id, id, `${id}@x.test`, NOW.toISOString(), NOW.toISOString()] })), "immediate");
}
const titles = async (userId: string) =>
  (await testDb().all("SELECT kind, title, href FROM notifications WHERE user_id = ? ORDER BY id", [userId])).map((r) => ({ ...r }));
const anyone = async () => (await testDb().all("SELECT user_id FROM notifications WHERE user_id LIKE 'ntf3-%'")).length;

describe.skipIf(!hasTestDb)("booked job change notifications", () => {
  let w: Awaited<ReturnType<typeof world>>;
  let job: number;
  const add = (over: Parameters<typeof addJob>[0] extends infer T ? Partial<T> : never = {}) =>
    addJob({ lead_id: w.leadA, scheduled_date: "2026-12-02", source: "booking", ...over });
  beforeEach(async () => {
    w = await world();
    await seedUsers();
    await testDb().run("UPDATE leads SET name = 'Ali Khan', owner_id = 'ntf3-sana' WHERE id = ?", [w.leadA]);
    job = await add();
  });
  afterAll(async () => { if (hasTestDb) await cleanup(); });

  const cancel = (version = 0, actor = admin) => cancelJob(actor, { jobId: job, version, reason: "Weather" }, NOW);

  it("cancelling a booked job tells the lead's owner", async () => {
    expect(await cancel()).toEqual({ ok: true });
    expect(await titles("ntf3-sana")).toEqual([{ kind: "booked_job_changed", title: "Ali Khan's wash was cancelled (Weather)", href: `/leads/${w.leadA}` }]);
  });

  it("a cancel with a re-book date is still one cancel notice", async () => {
    expect(await cancelJob(admin, { jobId: job, version: 0, reason: "Weather", rebookDate: "2026-12-05" }, NOW)).toEqual({ ok: true });
    expect(await titles("ntf3-sana")).toHaveLength(1);
  });

  it("rescheduling to another date says where it moved, with the time when known", async () => {
    expect(await rescheduleJob(admin, { jobId: job, version: 0, date: "2026-12-04", slotId: null, startTime: "14:30" }, NOW)).toEqual({ ok: true });
    expect(await titles("ntf3-sana")).toEqual([{ kind: "booked_job_changed", title: "Ali Khan's wash moved to Fri 4 Dec, 14:30", href: `/leads/${w.leadA}` }]);
  });

  it("an untimed job moves without a time", async () => {
    expect(await rescheduleJob(admin, { jobId: job, version: 0, date: "2026-12-04", slotId: null }, NOW)).toEqual({ ok: true });
    expect((await titles("ntf3-sana"))[0].title).toBe("Ali Khan's wash moved to Fri 4 Dec");
  });

  it("rescheduling to the same date with a new time notifies nobody", async () => {
    expect(await rescheduleJob(admin, { jobId: job, version: 0, date: "2026-12-02", slotId: null, startTime: "09:00" }, NOW)).toEqual({ ok: true });
    expect(await anyone()).toBe(0);
  });

  it("assigning a backlog booked job to a new date says it moved", async () => {
    const r = await assignJob(admin, { jobId: job, version: 0, date: "2026-12-03", startTime: "10:00", durationMinutes: 90, slotId: null,
      leadWorkerId: w.akram, helperIds: [], helpersNeeded: 0 }, NOW);
    expect(r).toEqual({ ok: true });
    expect((await titles("ntf3-sana"))[0].title).toBe("Ali Khan's wash moved to Thu 3 Dec, 10:00");
  });

  it("assigning on the job's own date notifies nobody", async () => {
    expect(await assignJob(admin, { jobId: job, version: 0, date: "2026-12-02", startTime: "10:00", durationMinutes: 90, slotId: null,
      leadWorkerId: w.akram, helperIds: [], helpersNeeded: 0 }, NOW)).toEqual({ ok: true });
    expect(await anyone()).toBe(0);
  });

  it("a plan-source job's change notifies nobody", async () => {
    await testDb().run("UPDATE jobs SET source = 'plan' WHERE id = ?", [job]);
    expect(await cancel()).toEqual({ ok: true });
    expect(await anyone()).toBe(0);
  });

  it("goes to whoever owns the lead now", async () => {
    await testDb().run("UPDATE leads SET owner_id = 'ntf3-bilal' WHERE id = ?", [w.leadA]);
    expect(await cancel()).toEqual({ ok: true });
    expect(await titles("ntf3-bilal")).toHaveLength(1);
    expect(await titles("ntf3-sana")).toEqual([]);
  });

  it("a lead with no owner notifies nobody", async () => {
    await testDb().run("UPDATE leads SET owner_id = NULL WHERE id = ?", [w.leadA]);
    expect(await cancel()).toEqual({ ok: true });
    expect(await anyone()).toBe(0);
  });

  it("admin cancelling a lead they own notifies nobody", async () => {
    expect(await cancel(0, { ...admin, id: "ntf3-sana" })).toEqual({ ok: true });
    expect(await anyone()).toBe(0);
  });

  it("rejected cancel (stale version) writes no notification", async () => {
    expect((await cancel(5)).ok).toBe(false);
    expect(await anyone()).toBe(0);
  });
});
