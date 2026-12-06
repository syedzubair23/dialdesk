import { beforeEach, describe, expect, it } from "vitest";
import { hasTestDb } from "../db-env";
import { testDb } from "../fixtures/leads";
import { NOW, TODAY, admin, count, moneyWorld } from "./world";
import { recordPayment } from "@/features/money/record";
import { paymentsFor, receiptPathOf } from "@/features/money/queries";

let w: Awaited<ReturnType<typeof moneyWorld>>;
beforeEach(async () => { if (hasTestDb) w = await moneyWorld(); });

const PATH = "receipts/0b5c8a1e-1f2a-4c3d-9e8f-0a1b2c3d4e5f-AbC123.jpg";

describe.skipIf(!hasTestDb)("payment receipts", () => {
  const pay = (receiptPath?: string | null) => recordPayment(admin, { leadId: w.leadA, jobId: w.job, amount: 1000, method: "cash",
    collectedByWorkerId: w.akram, receivedDate: TODAY, receiptPath }, NOW);

  it("stores the receipt pathname in the insert and reports it only as a flag", async () => {
    expect(await pay(PATH)).toEqual({ ok: true });
    expect(await pay()).toEqual({ ok: true });
    expect(await testDb().get("SELECT receipt_path FROM payments ORDER BY id LIMIT 1")).toEqual({ receipt_path: PATH });
    const [plain, withPhoto] = await paymentsFor({ jobId: w.job });
    expect([withPhoto.hasReceipt, plain.hasReceipt]).toEqual([true, false]);
    expect(Object.values(withPhoto)).not.toContain(PATH);
    expect(await receiptPathOf(withPhoto.id)).toBe(PATH);
    expect(await receiptPathOf(plain.id)).toBeNull();
    expect(await receiptPathOf(999999)).toBeNull();
  });

  it("refuses a photo already attached to another payment (ux_payments_receipt)", async () => {
    expect(await pay(PATH)).toEqual({ ok: true });
    expect(await pay(PATH)).toEqual({ ok: false, error: "This photo is already attached to another payment" });
    expect(await count("payments")).toBe(1);
  });

  it("refuses a pathname outside receipts/ and writes nothing", async () => {
    expect(await pay("avatars/0b5c8a1e-1f2a-4c3d-9e8f-0a1b2c3d4e5f.jpg")).toEqual({ ok: false, error: "That receipt photo can't be used" });
    expect(await count("payments")).toBe(0);
  });
});
