import { describe, expect, it } from "vitest";
import { leadsHref, parseFilters } from "@/features/leads/filters";

describe("parseFilters", () => {
  it("caller cannot list all", () => {
    expect(parseFilters({ scope: "all" }, "caller").scope).toBe("mine");
    expect(parseFilters({ scope: "all" }, "admin").scope).toBe("all");
  });
  it("defaults and clean values", () => {
    expect(parseFilters({}, "caller")).toEqual({ scope: "mine", page: 1, region: "any" });
    // All leads (admin) still opens on the default DISCO: it is the big list.
    expect(parseFilters({ scope: "all" }, "admin").region).toBe("MEPCO");
    expect(parseFilters({}, "admin").region).toBe("any");
    expect(parseFilters({ q: "  Aslam ", status: "booked", region: "LESCO", page: "3" }, "caller"))
      .toEqual({ scope: "mine", page: 3, q: "Aslam", status: "booked", region: "LESCO" });
  });
  it("ignores junk", () => {
    expect(parseFilters({ status: "hacked", page: "-4", region: "x'; DROP" }, "caller")).toEqual({ scope: "mine", page: 1, region: "any" });
  });

  it("accepts supported sort options and rejects unknown fields", () => {
    expect(parseFilters({ sort: "size", direction: "asc" }, "caller")).toMatchObject({ sort: "size", direction: "asc" });
    expect(parseFilters({ sort: "owner_id", direction: "asc" }, "caller")).not.toHaveProperty("sort");
  });
});

describe("DISCO default", () => {
  it("All leads opens on MEPCO; My leads on every DISCO", () => {
    expect(parseFilters({ scope: "all" }, "admin").region).toBe("MEPCO");
    expect(parseFilters({}, "admin").region).toBe("any");
    expect(parseFilters({}, "caller").region).toBe("any");
  });
  it("Any DISCO is kept explicitly so it survives paging", () => {
    expect(parseFilters({ region: "any" }, "admin").region).toBe("any");
  });
});

describe("extra filters (Filter menu)", () => {
  it("parses comma lists, keeps only known values, and drops empties", () => {
    const f = parseFilters({ phone: "missing,installer,bogus", follow: "overdue", missing: "site,," }, "caller");
    expect(f).toMatchObject({ phone: ["missing", "installer"], follow: ["overdue"], missing: ["site"] });
    expect(parseFilters({ phone: "bogus" }, "caller")).not.toHaveProperty("phone");
  });
  it("owner is admin-only and only on All leads", () => {
    expect(parseFilters({ owner: "u1,none" }, "caller")).not.toHaveProperty("owner");
    expect(parseFilters({ owner: "u1,none" }, "admin")).not.toHaveProperty("owner");
    expect(parseFilters({ scope: "all", owner: "u1,none,bad id!" }, "admin").owner).toEqual(["u1", "none"]);
  });
  it("round-trips through the URL", () => {
    const f = parseFilters({ phone: "has", size: "15-40" }, "caller");
    expect(leadsHref(f)).toContain("phone=has");
    expect(leadsHref(f)).toContain("size=15-40");
  });
});

describe("system size range (size)", () => {
  it("accepts min-max, open ends and decimals; normalises", () => {
    expect(parseFilters({ size: "15-40" }, "caller").size).toBe("15-40");
    expect(parseFilters({ size: "50-" }, "caller").size).toBe("50-");
    expect(parseFilters({ size: "-10" }, "caller").size).toBe("-10");
    expect(parseFilters({ size: "7.5-12" }, "caller").size).toBe("7.5-12");
    expect(parseFilters({ size: "40-15" }, "caller").size).toBe("15-40");
  });
  it("drops junk and empty ranges", () => {
    for (const size of ["-", "abc", "1-2-3", "x-5", "-1-5"]) expect(parseFilters({ size }, "caller")).not.toHaveProperty("size");
  });
});
