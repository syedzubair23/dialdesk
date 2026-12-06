import { beforeEach, describe, expect, it } from "vitest";
import { hasTestDb } from "../db-env";
import { addHandover, addJob, addPayment } from "../fixtures/service";
import { moneyWorld } from "./world";
import { customerBalances, jobPaymentState, paymentsFor, workerHoldings } from "@/features/money/queries";

let w: Awaited<ReturnType<typeof moneyWorld>>;
beforeEach(async () => { if (hasTestDb) w = await moneyWorld(); });

describe.skipIf(!hasTestDb)("workerHoldings", () => {
  it("holding = collected across jobs − handed over; a correction reduces it", async () => {
    const second = await addJob({ lead_id: w.leadB, status: "done", price: 2000, lead_worker_id: w.akram });
    await addPayment({ lead_id: w.leadA, job_id: w.job, amount: 3000, collected_by_worker_id: w.akram });
    await addPayment({ lead_id: w.leadB, job_id: second, amount: 2000, collected_by_worker_id: w.akram });
    await addPayment({ lead_id: w.leadB, job_id: second, amount: -500, collected_by_worker_id: w.akram, note: "Counted twice" });
    await addPayment({ lead_id: w.leadA, amount: 700 });
    await addHandover({ worker_id: w.akram, amount: 1500 });
    const rows = await workerHoldings();
    expect(rows.find((r) => r.workerId === w.akram)).toEqual({ workerId: w.akram, name: "Akram", collected: 4500, handedOver: 1500, holding: 3000 });
    expect(rows.find((r) => r.workerId === w.bilal)).toEqual({ workerId: w.bilal, name: "Bilal", collected: 0, handedOver: 0, holding: 0 });
    expect(rows[0].workerId).toBe(w.akram);
  });
});

describe.skipIf(!hasTestDb)("customerBalances", () => {
  it("charges done jobs only; an overpayment is a negative balance", async () => {
    await addJob({ lead_id: w.leadA, status: "cancelled", price: 9000 });
    await addJob({ lead_id: w.leadA, status: "backlog", price: 9000 });
    await addJob({ lead_id: w.leadA, status: "done", price: null });
    await addPayment({ lead_id: w.leadA, job_id: w.job, amount: 1000 });
    await addPayment({ lead_id: w.leadB, amount: 500 });
    const all = await customerBalances({ owingOnly: false });
    expect(all).toEqual([
      { leadId: w.leadA, name: expect.any(String), charged: 3000, paid: 1000, balance: 2000 },
      { leadId: w.leadB, name: expect.any(String), charged: 0, paid: 500, balance: -500 },
    ]);
    expect((await customerBalances({ owingOnly: true })).map((r) => r.leadId)).toEqual([w.leadA]);
  });
});

describe.skipIf(!hasTestDb)("jobPaymentState", () => {
  it("moves from unpaid to part, paid and credit", async () => {
    expect(await jobPaymentState(w.job)).toEqual({ price: 3000, paid: 0, state: "unpaid" });
    await addPayment({ lead_id: w.leadA, job_id: w.job, amount: 1000 });
    expect(await jobPaymentState(w.job)).toEqual({ price: 3000, paid: 1000, state: "part" });
    await addPayment({ lead_id: w.leadA, job_id: w.job, amount: 2500 });
    expect(await jobPaymentState(w.job)).toEqual({ price: 3000, paid: 3500, state: "credit" });
    const unpriced = await addJob({ lead_id: w.leadB, status: "done" });
    expect(await jobPaymentState(unpriced)).toEqual({ price: null, paid: 0, state: "unpriced" });
    expect(await jobPaymentState(999999)).toBeNull();
  });
});

describe.skipIf(!hasTestDb)("paymentsFor", () => {
  it("filters by lead, worker or job, newest first, with names", async () => {
    await addPayment({ lead_id: w.leadA, job_id: w.job, amount: 1000, collected_by_worker_id: w.akram, received_date: "2026-11-28" });
    await addPayment({ lead_id: w.leadA, amount: 200, received_date: "2026-11-29" });
    await addPayment({ lead_id: w.leadB, amount: 300, collected_by_worker_id: w.bilal });
    expect((await paymentsFor({ leadId: w.leadA })).map((p) => p.amount)).toEqual([200, 1000]);
    expect(await paymentsFor({ workerId: w.akram })).toEqual([expect.objectContaining({ amount: 1000, jobId: w.job, leadId: w.leadA,
      workerName: "Akram", method: "cash", receivedDate: "2026-11-28" })]);
    expect((await paymentsFor({ jobId: w.job })).map((p) => p.amount)).toEqual([1000]);
    expect(await paymentsFor({})).toHaveLength(3);
  });
});
