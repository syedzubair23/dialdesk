import { beforeEach, describe, expect, it } from "vitest";
import { hasTestDb } from "../db-env";
import { addJob, addPayment, addWorker } from "../fixtures/service";
import { moneyWorld } from "./world";
import { collectedBetween, customerBalances, leadBalance, paymentsFor, workerHoldings } from "@/features/money/queries";

let w: Awaited<ReturnType<typeof moneyWorld>>;
beforeEach(async () => { if (hasTestDb) w = await moneyWorld(); });

describe.skipIf(!hasTestDb)("money page reads", () => {
  it("owing customers exclude zero balances and credit", async () => {
    await addPayment({ lead_id: w.leadA, job_id: w.job, amount: 1000 });
    const second = await addJob({ lead_id: w.leadB, status: "done", price: 500 });
    await addPayment({ lead_id: w.leadB, job_id: second, amount: 500 });
    expect((await customerBalances({ owingOnly: true })).map((r) => [r.leadId, r.balance])).toEqual([[w.leadA, 2000]]);
    await addPayment({ lead_id: w.leadB, amount: 300 });
    expect((await customerBalances({ owingOnly: true })).map((r) => r.leadId)).toEqual([w.leadA]);
    expect((await customerBalances({ owingOnly: false })).find((r) => r.leadId === w.leadB)?.balance).toBe(-300);
  });

  it("collected between counts positive payments inside the range only", async () => {
    await addPayment({ lead_id: w.leadA, amount: 1000, received_date: "2026-11-05" });
    await addPayment({ lead_id: w.leadA, amount: 400, received_date: "2026-11-30" });
    await addPayment({ lead_id: w.leadA, amount: -100, received_date: "2026-11-06", note: "Fix" });
    await addPayment({ lead_id: w.leadA, amount: 900, received_date: "2026-12-01" });
    await addPayment({ lead_id: w.leadA, amount: 800, received_date: "2026-10-31" });
    expect(await collectedBetween("2026-11-01", "2026-12-01")).toBe(1400);
  });
});

describe.skipIf(!hasTestDb)("leadBalance", () => {
  it("charges done jobs and subtracts every payment", async () => {
    await addPayment({ lead_id: w.leadA, job_id: w.job, amount: 1200 });
    expect(await leadBalance(w.leadA)).toMatchObject({ charged: 3000, paid: 1200, balance: 1800 });
    expect(await leadBalance(w.leadB)).toMatchObject({ charged: 0, paid: 0, balance: 0 });
  });
});

describe.skipIf(!hasTestDb)("holdings and payment limits", () => {
  it("workerHoldings lists inactive workers too", async () => {
    const gone = await addWorker({ name: "Zafar", phone: "0300-9999999", active: 0 });
    expect((await workerHoldings()).map((r) => r.workerId)).toContain(gone);
  });
  it("paymentsFor honours a limit", async () => {
    for (const amount of [1, 2, 3]) await addPayment({ lead_id: w.leadA, amount });
    expect(await paymentsFor({ limit: 2 })).toHaveLength(2);
  });
});
