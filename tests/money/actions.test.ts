import { beforeEach, describe, expect, it, vi } from "vitest";

const revalidatePath = vi.fn();
const logError = vi.fn();
const q = { recordPayment: vi.fn(), recordHandover: vi.fn(), setJobPrice: vi.fn() };
let role = "admin";
let allowed = true;
vi.mock("next/cache", () => ({ revalidatePath }));
vi.mock("@/lib/guard", () => ({
  requireAdmin: async () => {
    if (role !== "admin") throw new Error("NEXT_REDIRECT");
    return { id: "a1", name: "A", email: "a@x.pk", role: "admin" };
  },
}));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: async () => allowed }));
vi.mock("@/lib/redact", () => ({ logError }));
vi.mock("@/features/money/record", () => ({ recordPayment: q.recordPayment, recordHandover: q.recordHandover }));
vi.mock("@/features/money/price", () => ({ setJobPrice: q.setJobPrice }));

const { recordPaymentAction, recordHandoverAction, setJobPriceAction } = await import("@/features/money/actions");
const pay = { leadId: 1, jobId: 2, amount: 500, method: "cash", collectedByWorkerId: 3, receivedDate: "2026-11-30" };
const calls = [
  ["recordPaymentAction", recordPaymentAction, pay, "recordPayment"],
  ["recordHandoverAction", recordHandoverAction, { workerId: 3, amount: 500, receivedDate: "2026-11-30" }, "recordHandover"],
  ["setJobPriceAction", setJobPriceAction, { jobId: 2, version: 1, price: 2500 }, "setJobPrice"],
] as const;

describe("money actions", () => {
  beforeEach(() => {
    role = "admin"; allowed = true;
    revalidatePath.mockClear(); logError.mockClear();
    Object.values(q).forEach((f) => f.mockReset());
  });

  it.each(calls)("%s refuses a caller before any query", async (_n, fn, input) => {
    role = "caller";
    await expect(fn(input)).rejects.toThrow("NEXT_REDIRECT");
    Object.values(q).forEach((f) => expect(f).not.toHaveBeenCalled());
  });

  it.each(calls)("%s: rate limit, success revalidates, failure and throw do not", async (_n, fn, input, query) => {
    allowed = false;
    expect(await fn(input)).toEqual({ ok: false, error: "Too many actions. Wait a minute." });
    allowed = true;
    q[query].mockResolvedValue({ ok: false, error: "x" });
    expect(await fn(input)).toEqual({ ok: false, error: "x" });
    expect(revalidatePath).not.toHaveBeenCalled();
    q[query].mockRejectedValue(new Error("boom"));
    expect(await fn(input)).toEqual({ ok: false, error: "Something went wrong" });
    expect(logError).toHaveBeenCalled();
    q[query].mockResolvedValue({ ok: true });
    expect(await fn(input)).toEqual({ ok: true });
    expect(revalidatePath).toHaveBeenCalledTimes(1);
  });

  it("rejects malformed input without querying", async () => {
    expect(await recordPaymentAction({ ...pay, method: "gold" })).toEqual({ ok: false, error: "Pick how it was paid" });
    expect(await recordPaymentAction({ ...pay, receivedDate: "2026-02-30" })).toEqual({ ok: false, error: "That date does not exist" });
    expect(await recordPaymentAction({ ...pay, leadId: "x" })).toEqual({ ok: false, error: "Check the details" });
    expect(await setJobPriceAction({ jobId: 2, version: 1, price: -5 })).toEqual({ ok: false, error: "Enter a price of 0 or more" });
    Object.values(q).forEach((f) => expect(f).not.toHaveBeenCalled());
  });
});
