import { beforeEach, describe, expect, it } from "vitest";
import { hasTestDb } from "../db-env";
import { testDb } from "../fixtures/leads";
import { addHandover, addJob, addPayment } from "../fixtures/service";
import { events } from "../jobs/world";
import { NOW, TODAY, admin, count, moneyWorld } from "./world";
import { recordHandover, recordPayment } from "@/features/money/record";
import { setJobPrice } from "@/features/money/price";

let w: Awaited<ReturnType<typeof moneyWorld>>;
beforeEach(async () => { if (hasTestDb) w = await moneyWorld(); });

describe.skipIf(!hasTestDb)("recordPayment", () => {
  const pay = (over: Partial<Parameters<typeof recordPayment>[1]> = {}) =>
    recordPayment(admin, { leadId: w.leadA, jobId: w.job, amount: 1000, method: "cash", collectedByWorkerId: w.akram,
      receivedDate: TODAY, ...over }, NOW);

  it("appends a payment row", async () => {
    expect(await pay({ note: "First half" })).toEqual({ ok: true });
    expect(await testDb().get("SELECT * FROM payments")).toMatchObject({ job_id: w.job, lead_id: w.leadA, amount: 1000, method: "cash",
      collected_by_worker_id: w.akram, received_date: TODAY, note: "First half", created_by: "admin1", created_at: NOW.toISOString() });
  });

  it("lets a helper on the job collect", async () => {
    expect(await pay({ collectedByWorkerId: w.bilal })).toEqual({ ok: true });
    expect(await testDb().get("SELECT collected_by_worker_id AS c FROM payments")).toEqual({ c: w.bilal });
  });

  it("refuses every bad payment by its message and writes nothing", async () => {
    expect(await pay({ amount: 0 })).toEqual({ ok: false, error: "Enter an amount" });
    expect(await pay({ amount: 10.5 })).toEqual({ ok: false, error: "Enter an amount" });
    expect(await pay({ amount: 20_000_000 })).toEqual({ ok: false, error: "That amount looks wrong" });
    expect(await pay({ amount: -500 })).toEqual({ ok: false, error: "Add a note explaining the correction" });
    expect(await pay({ receivedDate: "2026-12-01" })).toEqual({ ok: false, error: "Date can't be in the future" });
    expect(await pay({ leadId: w.leadB })).toEqual({ ok: false, error: "That job belongs to another customer" });
    expect(await pay({ jobId: 999999 })).toEqual({ ok: false, error: "This job no longer exists" });
    expect(await pay({ collectedByWorkerId: w.kashif })).toEqual({ ok: false, error: "That worker wasn't on this job" });
    expect(await pay({ jobId: undefined, collectedByWorkerId: 999999 })).toEqual({ ok: false, error: "That worker no longer exists" });
    expect(await pay({ leadId: 999999, jobId: undefined })).toEqual({ ok: false, error: "This lead no longer exists" });
    expect(await count("payments")).toBe(0);
  });

  it("takes an advance with no job, by the office or any existing worker, and from a do-not-call customer", async () => {
    await testDb().run("UPDATE leads SET dnc = 1 WHERE id = ?", [w.leadB]);
    await testDb().run("UPDATE workers SET active = 0 WHERE id = ?", [w.kashif]);
    expect(await pay({ leadId: w.leadB, jobId: undefined, collectedByWorkerId: null, method: "bank" })).toEqual({ ok: true });
    expect(await pay({ leadId: w.leadB, jobId: undefined, collectedByWorkerId: w.kashif })).toEqual({ ok: true });
    expect(await count("payments")).toBe(2);
  });
});

describe.skipIf(!hasTestDb)("recordHandover", () => {
  const hand = (amount: number, note?: string) => recordHandover(admin, { workerId: w.akram, amount, receivedDate: TODAY, note }, NOW);

  it("records cash up to what the worker holds; more needs a note", async () => {
    await addPayment({ lead_id: w.leadA, job_id: w.job, amount: 2500, collected_by_worker_id: w.akram });
    expect(await hand(3000)).toEqual({ ok: false, error: "Akram only holds Rs 2,500. Add a note to record more." });
    expect(await hand(2000)).toEqual({ ok: true });
    expect(await hand(1000)).toEqual({ ok: false, error: "Akram only holds Rs 500. Add a note to record more." });
    expect(await hand(1000, "Paid back an old loan too")).toEqual({ ok: true });
    expect(await testDb().get("SELECT worker_id, amount, received_by, note FROM handovers ORDER BY id DESC LIMIT 1"))
      .toMatchObject({ worker_id: w.akram, amount: 1000, received_by: "admin1", note: "Paid back an old loan too" });
  });

  it("applies the amount, date and worker rules", async () => {
    expect(await hand(0)).toEqual({ ok: false, error: "Enter an amount" });
    expect(await hand(-100)).toEqual({ ok: false, error: "Add a note explaining the correction" });
    expect(await recordHandover(admin, { workerId: w.akram, amount: 100, receivedDate: "2026-12-01", note: "x" }, NOW))
      .toEqual({ ok: false, error: "Date can't be in the future" });
    expect(await recordHandover(admin, { workerId: 999999, amount: 100, receivedDate: TODAY }, NOW))
      .toEqual({ ok: false, error: "That worker no longer exists" });
    expect(await count("handovers")).toBe(0);
  });

  it("a correction (−500 with a note) is recorded", async () => {
    await addHandover({ worker_id: w.akram, amount: 1000, note: "loan" });
    expect(await hand(-500, "Counted twice")).toEqual({ ok: true });
  });
});

describe.skipIf(!hasTestDb)("setJobPrice", () => {
  it("changes the price under the job's version and logs price_changed", async () => {
    expect(await setJobPrice(admin, { jobId: w.job, version: 0, price: 3500 }, NOW)).toEqual({ ok: true });
    expect(await testDb().get("SELECT price, version FROM jobs WHERE id = ?", [w.job])).toMatchObject({ price: 3500, version: 1 });
    expect(await events(w.job)).toEqual([{ kind: "price_changed", detail: { from: 3000, to: 3500 } }]);
    expect(await setJobPrice(admin, { jobId: w.job, version: 0, price: 4000 }, NOW))
      .toEqual({ ok: false, error: "This changed. Reload to see the latest." });
    expect(await setJobPrice(admin, { jobId: w.job, version: 1, price: null }, NOW)).toEqual({ ok: true });
  });

  it("refuses a bad price and a cancelled job", async () => {
    expect(await setJobPrice(admin, { jobId: w.job, version: 0, price: -1 }, NOW)).toEqual({ ok: false, error: "Enter a price of 0 or more" });
    expect(await setJobPrice(admin, { jobId: w.job, version: 0, price: 10_000_001 }, NOW))
      .toEqual({ ok: false, error: "The price can't be above Rs 10,000,000" });
    const cancelled = await addJob({ lead_id: w.leadB, status: "cancelled", price: 100 });
    expect(await setJobPrice(admin, { jobId: cancelled, version: 0, price: 200 }, NOW))
      .toEqual({ ok: false, error: "This job is cancelled and can't be changed that way" });
    expect(await setJobPrice(admin, { jobId: 999999, version: 0, price: 200 }, NOW)).toEqual({ ok: false, error: "This job no longer exists" });
  });
});
