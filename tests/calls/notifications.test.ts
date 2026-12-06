import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { hasTestDb } from "../db-env";
import { resetLeads, testDb } from "../fixtures/leads";
import { addJob, addWorker, resetService } from "../fixtures/service";
import { recordOutcome } from "@/features/calls/queries";
import type { SessionUser } from "@/lib/guard-core";

const NOW = new Date("2026-11-29T10:00:00Z");
const LATER = new Date("2026-11-29T11:00:00Z");
const lease = "2026-11-29T10:30:00.000Z";
const caller = { id: "u1", name: "Sana", email: "a@x.pk", role: "caller" as const };
const admins = ["ntf-admin1", "ntf-admin2"];
const ids = [...admins, "ntf-banned", "ntf-owner"];

const cleanup = () => testDb().batch(["DELETE FROM notifications", ...ids.map((id) => ({ sql: "DELETE FROM user WHERE id = ?", args: [id] }))], "immediate");
async function seedUsers() {
  await cleanup();
  const rows: [string, string, number][] = [["ntf-admin1", "admin", 0], ["ntf-admin2", "admin", 0], ["ntf-banned", "admin", 1], ["ntf-owner", "caller", 0]];
  await testDb().batch(rows.map(([id, role, banned]) => ({
    sql: "INSERT INTO user (id, name, email, emailVerified, createdAt, updatedAt, role, banned) VALUES (?, ?, ?, 1, ?, ?, ?, ?)",
    args: [id, id, `${id}@x.test`, NOW.toISOString(), NOW.toISOString(), role, banned] })), "immediate");
}
// Other users in the test DB are admins too, so only the fixtures' own rows are compared.
const mine = async () => (await testDb().all("SELECT user_id, kind, title, href, dedupe_key FROM notifications ORDER BY id"))
  .filter((r) => String(r.user_id).startsWith("ntf-"));
const forCaller = () => testDb().all("SELECT kind FROM notifications WHERE user_id = ?", [caller.id]);
const forAdmin1 = async () => (await mine()).filter((r) => r.user_id === "ntf-admin1");
const asAdmin = { ...caller, id: "ntf-admin1", name: "Boss", role: "admin" as const };

describe.skipIf(!hasTestDb)("call outcome notifications", () => {
  let id: number;
  const book = (date: string, version = 0, at = NOW, who: SessionUser = caller) =>
    recordOutcome(who, { leadId: id, version, outcome: "booked", followUpAt: date }, at);
  beforeEach(async () => {
    await resetService();
    id = (await resetLeads([{ key: "b", name: "Ali Khan", owner_id: "u1", lease_until: lease, phones: ["0300-1111111"] }])).b;
    await seedUsers();
  });
  afterAll(async () => { if (hasTestDb) await cleanup(); });

  it("a new booking tells every other admin, with the job link", async () => {
    expect(await book("2026-12-03T10:00")).toEqual({ ok: true });
    const job = await testDb().get("SELECT id FROM jobs WHERE lead_id = ?", [id]);
    const rows = await mine();
    expect(rows.map((r) => r.user_id)).toEqual(admins);
    expect(await forCaller()).toEqual([]);
    for (const r of rows) {
      expect(r).toMatchObject({ kind: "booking", title: "Sana booked a wash for Ali Khan (Thu 3 Dec)", href: `/admin/schedule?job=${job.id}` });
    }
  });

  it("an admin who books is not told about their own booking", async () => {
    await book("2026-12-03T10:00", 0, NOW, asAdmin);
    expect((await mine()).map((r) => r.user_id)).toEqual(["ntf-admin2"]);
  });

  it("a lead without a name is called Lead <id>", async () => {
    await testDb().run("UPDATE leads SET name = NULL WHERE id = ?", [id]);
    await book("2026-12-03T10:00");
    expect((await forAdmin1())[0].title).toBe(`Sana booked a wash for Lead ${id} (Thu 3 Dec)`);
  });

  it("re-booking an assigned job to a new date says it is back in the backlog", async () => {
    const w = await addWorker();
    const job = await addJob({ lead_id: id, scheduled_date: "2026-12-01", status: "assigned", lead_worker_id: w, source: "booking" });
    expect(await book("2026-12-03T10:00")).toEqual({ ok: true });
    const rows = await forAdmin1();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ kind: "booking", title: "Sana moved Ali Khan's wash to Thu 3 Dec (back in the backlog)", href: `/admin/schedule?job=${job}` });
  });

  it("re-booking a backlog job omits the backlog note", async () => {
    await addJob({ lead_id: id, scheduled_date: "2026-12-01", status: "backlog", source: "booking" });
    expect(await book("2026-12-03T10:00")).toEqual({ ok: true });
    expect((await forAdmin1())[0].title).toBe("Sana moved Ali Khan's wash to Thu 3 Dec");
  });

  it("an admin's re-book tells the lead's owner when the date changes, and nobody when it does not", async () => {
    await addJob({ lead_id: id, scheduled_date: "2026-12-01", status: "backlog", source: "booking" });
    await testDb().run("UPDATE leads SET owner_id = 'ntf-owner' WHERE id = ?", [id]);
    expect(await book("2026-12-01T10:00", 0, NOW, asAdmin)).toEqual({ ok: true });
    expect(await mine()).toEqual([]);
    expect(await book("2026-12-03T10:00", 1, LATER, asAdmin)).toEqual({ ok: true });
    const owner = (await mine()).filter((r) => r.user_id === "ntf-owner");
    expect(owner).toHaveLength(1);
    expect(owner[0]).toMatchObject({ kind: "booked_job_changed", href: `/leads/${id}` });
    expect(owner[0].title).toBe("Boss moved Ali Khan's wash to Thu 3 Dec");
  });

  it("a job that was not a booking does not tell the owner", async () => {
    await addJob({ lead_id: id, scheduled_date: "2026-12-01", status: "backlog", source: "manual" });
    await testDb().run("UPDATE leads SET owner_id = 'ntf-owner' WHERE id = ?", [id]);
    expect(await book("2026-12-03T10:00", 0, NOW, asAdmin)).toEqual({ ok: true });
    expect((await mine()).filter((r) => r.user_id === "ntf-owner")).toEqual([]);
  });

  it("a caller re-booking their own lead's date notifies no caller", async () => {
    await addJob({ lead_id: id, scheduled_date: "2026-12-01", status: "backlog", source: "booking" });
    expect(await book("2026-12-03T10:00")).toEqual({ ok: true });
    expect((await mine()).map((r) => [r.user_id, r.kind])).toEqual(admins.map((a) => [a, "booking"]));
    expect(await forCaller()).toEqual([]);
  });

  it("a same-date re-book writes no notification", async () => {
    await addJob({ lead_id: id, scheduled_date: "2026-12-01", status: "assigned", source: "booking", start_time: "09:00" });
    expect(await book("2026-12-01T15:00")).toEqual({ ok: true });
    expect(await mine()).toEqual([]);
  });

  it("rejected outcome (stale version) writes no notification", async () => {
    expect((await book("2026-12-03T10:00", 9)).ok).toBe(false);
    expect(await mine()).toEqual([]);
  });

  describe("do-not-call", () => {
    const dnc = (at = NOW, leadId = id, version = 0) => recordOutcome(caller, { leadId, version, outcome: "dnc" }, at);

    it("tells every admin once per open job", async () => {
      const job = await addJob({ lead_id: id, scheduled_date: "2026-12-05", status: "backlog" });
      expect(await dnc()).toEqual({ ok: true });
      const rows = await mine();
      expect(rows.map((r) => r.user_id)).toEqual(admins);
      for (const r of rows) {
        expect(r).toMatchObject({ kind: "dnc_open_job", title: "Ali Khan is do-not-call but has an open job",
          href: `/admin/schedule?job=${job}`, dedupe_key: `dnc_open_job:${job}` });
      }
    });

    it("a lead with no open job notifies nobody; a finished job does not count", async () => {
      await addJob({ lead_id: id, scheduled_date: "2026-11-01", status: "done", done_date: "2026-11-01" });
      expect(await dnc()).toEqual({ ok: true });
      expect(await mine()).toEqual([]);
    });

    it("spread to another lead with an open job notifies for that job too", async () => {
      const both = await resetLeads([
        { key: "a", name: "Ali Khan", owner_id: "u1", lease_until: lease, phones: ["0300-1111111"] },
        { key: "b", name: "Bilal", phones: ["0300-1111111"] }]);
      await seedUsers();
      const jobA = await addJob({ lead_id: both.a, status: "backlog" });
      const jobB = await addJob({ lead_id: both.b, status: "assigned" });
      await dnc(NOW, both.a);
      const rows = (await forAdmin1()).map((r) => [r.title, r.dedupe_key]);
      expect(rows).toHaveLength(2);
      expect(rows).toEqual(expect.arrayContaining([
        ["Ali Khan is do-not-call but has an open job", `dnc_open_job:${jobA}`],
        ["Bilal is do-not-call but has an open job", `dnc_open_job:${jobB}`]]));
    });

    it("recording do-not-call twice leaves one row per admin and job", async () => {
      await addJob({ lead_id: id, status: "backlog" });
      await dnc();
      await testDb().run("UPDATE leads SET dnc = 0 WHERE id = ?", [id]);
      await dnc(LATER, id, 2);
      expect((await mine()).map((r) => r.user_id)).toEqual(admins);
    });

    it("a rejected do-not-call writes nothing", async () => {
      await addJob({ lead_id: id, status: "backlog" });
      expect((await dnc(NOW, id, 9)).ok).toBe(false);
      expect(await mine()).toEqual([]);
    });
  });
});
