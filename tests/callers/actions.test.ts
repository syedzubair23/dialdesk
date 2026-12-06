import { beforeEach, describe, expect, it, vi } from "vitest";

const setActive = vi.fn(async () => ({ ok: true }));
const handOverAll = vi.fn(async () => 3);
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth", () => ({ getAuth: () => ({}) }));
vi.mock("@/lib/guard", () => ({ requireAdmin: async () => ({ id: "admin1", name: "Z", email: "z@x.pk", role: "admin" }) }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: async () => true }));
vi.mock("@/features/callers/service", () => ({ setActive, inviteCaller: vi.fn(), setPassword: vi.fn(), setRole: vi.fn() }));
vi.mock("@/features/leads/reassign", () => ({ handOverAll }));
const { setActiveAction } = await import("@/features/callers/actions");

describe("setActiveAction", () => {
  beforeEach(() => { setActive.mockClear(); handOverAll.mockClear(); });

  it("deactivating requires someone to take over the leads", async () => {
    expect(await setActiveAction({ userId: "c1", active: false })).toEqual({ ok: false, error: "Choose who takes over their leads" });
    expect(setActive).not.toHaveBeenCalled();
  });

  it("cannot hand leads to the person being deactivated", async () => {
    expect(await setActiveAction({ userId: "c1", active: false, handoverTo: "c1" })).toEqual({ ok: false, error: "Choose who takes over their leads" });
  });

  it("hands over the leads, then deactivates", async () => {
    expect(await setActiveAction({ userId: "c1", active: false, handoverTo: "c2" })).toEqual({ ok: true, message: "Deactivated. 3 leads moved." });
    expect(handOverAll).toHaveBeenCalledWith("c1", "c2", "admin1");
    expect(setActive).toHaveBeenCalled();
  });

  it("reactivating needs no hand-over", async () => {
    expect(await setActiveAction({ userId: "c1", active: true })).toEqual({ ok: true, message: "Reactivated" });
    expect(handOverAll).not.toHaveBeenCalled();
  });
});
