import { beforeEach, describe, expect, it, vi } from "vitest";

const listWorkers = vi.fn();
const listWorkerNames = vi.fn(async () => [{ id: 1, name: "Akram" }]);
const paymentsFor = vi.fn(async () => []);
const leadBalance = vi.fn(async () => ({ leadId: 5, name: "", charged: 0, paid: 0, balance: 0 }));
vi.mock("@/features/workers/queries", () => ({ listWorkers, listWorkerNames }));
vi.mock("@/features/money/queries", () => ({ leadBalance, paymentsFor }));
const { leadMoneyData } = await import("@/features/money/lead-data");

beforeEach(() => vi.clearAllMocks());

describe("leadMoneyData", () => {
  it("never loads full worker rows, for callers or admins", async () => {
    await leadMoneyData(5, false);
    await leadMoneyData(5, true);
    expect(listWorkers).not.toHaveBeenCalled();
    expect((await leadMoneyData(5, true)).workers).toEqual([{ id: 1, name: "Akram" }]);
  });
  it("gives callers the balance but no payments", async () => {
    expect((await leadMoneyData(5, false)).payments).toEqual([]);
    expect(paymentsFor).not.toHaveBeenCalled();
  });
  it("loads an admin's payments for the lead", async () => {
    await leadMoneyData(5, true);
    expect(paymentsFor).toHaveBeenCalledWith({ leadId: 5 });
  });
});
