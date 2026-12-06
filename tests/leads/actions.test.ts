import { beforeEach, describe, expect, it, vi } from "vitest";

const reassign = vi.fn(async () => ({ ok: true }));
const reassignMany = vi.fn(async () => ({ moved: 2, skipped: 0 }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/guard", () => ({ requireAdmin: async () => ({ id: "admin1", name: "Z", email: "z@x.pk", role: "admin" }) }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: async () => true }));
vi.mock("@/features/leads/reassign", () => ({ reassign, reassignMany }));
const { reassignLead, reassignLeads } = await import("@/features/leads/actions");

describe("lead reassignment actions", () => {
  beforeEach(() => { reassign.mockClear(); reassignMany.mockClear(); });

  it("reassignLead passes the admin's id as the actor", async () => {
    expect(await reassignLead({ leadId: 5, version: 1, toUserId: "c2" })).toEqual({ ok: true });
    expect(reassign).toHaveBeenCalledWith(5, 1, "c2", "admin1");
  });

  it("reassignLeads passes the admin's id as the actor", async () => {
    expect(await reassignLeads({ items: [{ leadId: 5, version: 1 }, { leadId: 6, version: 0 }], toUserId: "c2" })).toMatchObject({ ok: true });
    expect(reassignMany).toHaveBeenCalledWith([{ leadId: 5, version: 1 }, { leadId: 6, version: 0 }], "c2", "admin1");
  });
});
