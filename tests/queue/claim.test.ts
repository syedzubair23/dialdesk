import { beforeEach, describe, expect, it } from "vitest";
import { hasTestDb } from "../db-env";
import { resetLeads as resetFixtures } from "../fixtures/leads";
import { claimNextLead, currentLease, hasClaimable } from "@/features/queue/queries";

const NOW = new Date("2026-11-29T10:00:00Z");
const past = new Date(NOW.getTime() - 60_000).toISOString();

const resetLeads = (rows: Parameters<typeof resetFixtures>[0]) =>
  resetFixtures(rows.map((row) => ({ region: "MEPCO", ...row })));

describe.skipIf(!hasTestDb)("claimNextLead", () => {
  beforeEach(async () => { await resetLeads([{ key: "a", score: 90 }, { key: "b", score: 80 }]); });

  it("gives the highest score first with a 30-minute lease", async () => {
    const lead = await claimNextLead("u1", NOW);
    expect(lead?.lead_key).toBe("a");
    expect(lead?.lease_until).toBe("2026-11-29T10:30:00.000Z");
    expect(lead?.owner_id).toBe("u1");
  });

  it("defaults to MEPCO even when another DISCO has higher scores", async () => {
    await resetLeads([{ key: "lesco", region: "LESCO", score: 100 }, { key: "mepco" }]);
    expect((await claimNextLead("u1", NOW))?.lead_key).toBe("mepco");
    expect(await hasClaimable(NOW)).toBe(false);
  });

  it("uses the same multi-DISCO selection for availability and claims", async () => {
    await resetLeads([{ key: "iesco", region: "IESCO", score: 100 }, { key: "lesco", region: "LESCO", score: 90 }, { key: "mepco" }]);
    const regions = ["MEPCO", "LESCO"] as const;
    expect(await hasClaimable(NOW, regions)).toBe(true);
    expect((await claimNextLead("u1", NOW, regions))?.lead_key).toBe("lesco");
    expect((await claimNextLead("u2", NOW, regions))?.lead_key).toBe("mepco");
    expect(await hasClaimable(NOW, regions)).toBe(false);
  });

  it("two simultaneous claims get different leads", async () => {
    const [x, y] = await Promise.all([claimNextLead("u1", NOW), claimNextLead("u2", NOW)]);
    expect(new Set([x?.lead_key, y?.lead_key])).toEqual(new Set(["a", "b"]));
  });

  it("simultaneous requests from the same caller keep one active lease", async () => {
    const [first, second] = await Promise.all([claimNextLead("u1", NOW), claimNextLead("u1", NOW)]);
    expect(first?.lead_key).toBe("a");
    expect(second?.id).toBe(first?.id);
    expect((await claimNextLead("u2", NOW))?.lead_key).toBe("b");
  });

  it("expired lease can be claimed by another caller", async () => {
    await resetLeads([{ key: "a", score: 90, owner_id: "u1", lease_until: past }]);
    expect((await claimNextLead("u2", NOW))?.owner_id).toBe("u2");
  });

  it("dnc lead is never claimed", async () => {
    await resetLeads([{ key: "a", score: 90, dnc: 1 }, { key: "b", score: 10 }]);
    expect((await claimNextLead("u1", NOW))?.lead_key).toBe("b");
  });

  it("claimNextLead returns null when nothing is claimable", async () => {
    await resetLeads([{ key: "a", status: "booked" }, { key: "b", owner_id: "u9" }]);
    expect(await claimNextLead("u1", NOW)).toBeNull();
  });

  it("reload returns the same leased lead", async () => {
    const first = await claimNextLead("u1", NOW);
    expect((await currentLease("u1", NOW))?.id).toBe(first?.id);
    expect((await claimNextLead("u1", NOW, ["LESCO"]))?.id).toBe(first?.id);
  });

  describe("a number is only called once", () => {
    const P = "0300-5550001";
    it("skips a lead whose only number was already called on another lead", async () => {
      await resetLeads([{ key: "called", status: "contacted", phones: [P], score: 10 }, { key: "dup", phones: [P], score: 90 }, { key: "fresh", score: 50 }]);
      expect((await claimNextLead("u1", NOW))?.lead_key).toBe("fresh");
    });

    it("still offers a lead that has a number nobody has called", async () => {
      await resetLeads([{ key: "called", status: "contacted", phones: [P] }, { key: "dup", phones: [P, "0300-5550002"], score: 90 }]);
      expect((await claimNextLead("u1", NOW))?.lead_key).toBe("dup");
    });

    it("skips a lead whose number someone else is calling right now", async () => {
      await resetLeads([{ key: "live", owner_id: "u2", lease_until: "2026-11-29T10:20:00Z", phones: [P] },
        { key: "dup", phones: [P], score: 90 }, { key: "fresh", score: 50 }]);
      expect((await claimNextLead("u1", NOW))?.lead_key).toBe("fresh");
    });

    it("skips a lead that shares a number with a do-not-call lead", async () => {
      await resetLeads([{ key: "blocked", dnc: 1, phones: [P] }, { key: "dup", phones: [P], score: 90 }]);
      expect(await claimNextLead("u1", NOW)).toBeNull();
    });

    it("skips leads with no phone number", async () => {
      await resetLeads([{ key: "none", phones: [], score: 99 }, { key: "fresh", score: 50 }]);
      expect((await claimNextLead("u1", NOW))?.lead_key).toBe("fresh");
      expect(await hasClaimable(NOW)).toBe(false);
    });
  });

  it("phones come back as a list", async () => {
    expect((await claimNextLead("u1", NOW))?.phones).toEqual(["0300-0000001"]);
  });
});
