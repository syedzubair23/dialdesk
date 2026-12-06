import { describe, expect, it } from "vitest";
import { checkAmount, checkPayment, holdingError, paymentState, type PaymentContext } from "@/features/money/rules";
import { formatMoney } from "@/lib/format";

const TODAY = "2026-11-30";
const ctx: PaymentContext = { today: TODAY, jobLeadId: 7, jobWorkers: [1, 2], workerExists: true };
const ok = { leadId: 7, jobId: 3, amount: 2500, receivedDate: TODAY, collectedByWorkerId: 1 };

describe("checkAmount", () => {
  it("needs a non-zero whole amount within Rs 10,000,000", () => {
    expect(checkAmount(0)).toBe("Enter an amount");
    expect(checkAmount(12.5)).toBe("Enter an amount");
    expect(checkAmount(Number.NaN)).toBe("Enter an amount");
    expect(checkAmount(10_000_001)).toBe("That amount looks wrong");
    expect(checkAmount(-10_000_001, "typo")).toBe("That amount looks wrong");
    expect(checkAmount(10_000_000)).toBeNull();
  });

  it("a negative correction needs a note", () => {
    expect(checkAmount(-500)).toBe("Add a note explaining the correction");
    expect(checkAmount(-500, "   ")).toBe("Add a note explaining the correction");
    expect(checkAmount(-500, "Counted twice")).toBeNull();
  });
});

describe("checkPayment", () => {
  it("accepts a payment collected by a worker on the job", () => {
    expect(checkPayment(ok, ctx)).toBeNull();
  });

  it("refuses a future date and a date that does not exist", () => {
    expect(checkPayment({ ...ok, receivedDate: "2026-12-01" }, ctx)).toBe("Date can't be in the future");
    expect(checkPayment({ ...ok, receivedDate: "2026-02-30" }, ctx)).toBe("That date does not exist");
  });

  it("refuses a job of another lead, or a job that is gone", () => {
    expect(checkPayment(ok, { ...ctx, jobLeadId: 8 })).toBe("That job belongs to another customer");
    expect(checkPayment(ok, { ...ctx, jobLeadId: null })).toBe("This job no longer exists");
  });

  it("refuses a collector who was not on the job", () => {
    expect(checkPayment({ ...ok, collectedByWorkerId: 9 }, ctx)).toBe("That worker wasn't on this job");
  });

  it("an advance without a job needs only an existing collector", () => {
    const advance = { ...ok, jobId: undefined, collectedByWorkerId: 9 };
    expect(checkPayment(advance, { ...ctx, jobLeadId: null, jobWorkers: [] })).toBeNull();
    expect(checkPayment(advance, { ...ctx, jobLeadId: null, jobWorkers: [], workerExists: false })).toBe("That worker no longer exists");
    expect(checkPayment({ ...advance, collectedByWorkerId: null }, { ...ctx, jobLeadId: null, workerExists: false })).toBeNull();
  });

  it("checks the amount first", () => {
    expect(checkPayment({ ...ok, amount: 0, receivedDate: "2027-01-01" }, ctx)).toBe("Enter an amount");
  });
});

describe("paymentState", () => {
  it("names the state of a job's money", () => {
    expect(paymentState(null, 0)).toBe("unpriced");
    expect(paymentState(3000, 0)).toBe("unpaid");
    expect(paymentState(3000, 1000)).toBe("part");
    expect(paymentState(3000, 3000)).toBe("paid");
    expect(paymentState(3000, 3500)).toBe("credit");
    expect(paymentState(0, 0)).toBe("paid");
  });
});

describe("holdingError", () => {
  it("formats the amount with thousands separators", () => {
    expect(formatMoney(2500)).toBe("Rs 2,500");
    expect(holdingError("Akram", 2500)).toBe("Akram only holds Rs 2,500. Add a note to record more.");
    expect(holdingError("Akram", -400)).toBe("Akram only holds Rs 0. Add a note to record more.");
  });
});
