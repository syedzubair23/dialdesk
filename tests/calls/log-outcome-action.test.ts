import { beforeEach, describe, expect, it, vi } from "vitest";

const revalidatePath = vi.fn();
const recordOutcome = vi.fn();
const claimNextLead = vi.fn();
vi.mock("next/cache", () => ({ revalidatePath }));
vi.mock("@/lib/guard", () => ({ requireUser: async () => ({ id: "u1", name: "A", email: "a@x.pk", role: "caller" }) }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: async () => true }));
vi.mock("@/features/calls/queries", () => ({ recordOutcome }));
vi.mock("@/features/queue/queries", () => ({ claimNextLead }));

const { logOutcome } = await import("@/features/calls/actions");
const input = { leadId: 1, version: 0, outcome: "no_answer" };

describe("logOutcome action", () => {
  beforeEach(() => { revalidatePath.mockClear(); claimNextLead.mockClear(); });

  it("a rejected outcome keeps the screen as it is so the message stays visible", async () => {
    recordOutcome.mockResolvedValue({ ok: false, error: "This lead was taken by someone else" });
    expect(await logOutcome(input, { claimNext: true })).toEqual({ ok: false, error: "This lead was taken by someone else" });
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(claimNextLead).not.toHaveBeenCalled();
  });

  it("a saved outcome refreshes and hands over the next lead", async () => {
    recordOutcome.mockResolvedValue({ ok: true });
    expect(await logOutcome(input, { claimNext: true, regions: ["MEPCO", "LESCO"] })).toEqual({ ok: true });
    expect(claimNextLead).toHaveBeenCalledWith("u1", undefined, ["MEPCO", "LESCO"]);
    expect(revalidatePath).toHaveBeenCalled();
  });
});

describe("logOutcome action edge cases", () => {
  beforeEach(() => { revalidatePath.mockClear(); claimNextLead.mockReset(); recordOutcome.mockReset(); });

  it("a saved outcome stays saved even if loading the next lead fails", async () => {
    recordOutcome.mockResolvedValue({ ok: true });
    claimNextLead.mockRejectedValue(new Error("network"));
    expect(await logOutcome(input, { claimNext: true })).toEqual({ ok: true });
    expect(revalidatePath).toHaveBeenCalled();
  });

  it("an impossible follow-up date is explained, not a generic error", async () => {
    expect(await logOutcome({ ...input, outcome: "call_back", followUpAt: "2026-02-30T11:00" })).toEqual({ ok: false, error: "That date does not exist" });
    expect(recordOutcome).not.toHaveBeenCalled();
  });
});
