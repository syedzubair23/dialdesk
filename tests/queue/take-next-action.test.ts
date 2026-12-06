import { describe, expect, it, vi } from "vitest";

const claimNextLead = vi.fn();
let allowed = true;
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/guard", () => ({ requireUser: async () => ({ id: "u1", name: "A", email: "a@x.pk", role: "caller" }) }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: async () => allowed }));
vi.mock("@/features/queue/queries", () => ({ claimNextLead }));

const { takeNextLead } = await import("@/features/queue/actions");

describe("takeNextLead", () => {
  it("defaults to MEPCO and forwards an explicit multi-DISCO selection", async () => {
    await takeNextLead();
    expect(claimNextLead).toHaveBeenLastCalledWith("u1", undefined, ["MEPCO"]);
    await takeNextLead(["MEPCO", "LESCO"]);
    expect(claimNextLead).toHaveBeenLastCalledWith("u1", undefined, ["MEPCO", "LESCO"]);
  });

  it("rejects an empty or unknown selection", async () => {
    claimNextLead.mockClear();
    expect(await takeNextLead([])).toMatchObject({ ok: false });
    expect(await takeNextLead(["unknown"])).toMatchObject({ ok: false });
    expect(claimNextLead).not.toHaveBeenCalled();
  });
  it("is rate limited", async () => {
    allowed = false;
    expect(await takeNextLead()).toEqual({ ok: false, error: "Too many actions. Wait a minute." });
    expect(claimNextLead).not.toHaveBeenCalled();
  });
});
