import { beforeEach, describe, expect, it } from "vitest";
import { hasTestDb } from "../db-env";
import { resetLeads, testDb } from "../fixtures/leads";
import { addJob, resetService } from "../fixtures/service";
import { searchLeadsFor } from "@/features/jobs/lead-search";

describe.skipIf(!hasTestDb)("searchLeadsFor", () => {
  let ids: Record<string, number>;
  beforeEach(async () => {
    ids = await resetLeads([
      { key: "a", name: "Ali Khan", phones: ["0300-1234567"], region: "MEPCO", size: 10 },
      { key: "b", name: "Sana Ali", phones: ["0321-7654321"] },
      { key: "c", name: "Ali Raza", dnc: 1 },
      { key: "d", name: "Bashir" },
    ]);
    await resetService();
    await testDb().run("UPDATE leads SET site_location = 'Gulgasht, Multan' WHERE id = ?", [ids.d]);
  });

  it("finds by name, skipping do-not-call leads", async () => {
    const found = await searchLeadsFor("ali");
    expect(found.map((l) => l.name)).toEqual(["Ali Khan", "Sana Ali"]);
    expect(found[0]).toEqual({ id: ids.a, name: "Ali Khan", area: null, region: "MEPCO", size: 10, hasOpenJob: false });
  });

  it("finds by phone digits and by area", async () => {
    expect((await searchLeadsFor("0300 123")).map((l) => l.id)).toEqual([ids.a]);
    expect((await searchLeadsFor("gulgasht")).map((l) => l.id)).toEqual([ids.d]);
  });

  it("flags a lead that already has an open job", async () => {
    await addJob({ lead_id: ids.b, scheduled_date: "2030-01-02" });
    expect((await searchLeadsFor("sana"))[0].hasOpenJob).toBe(true);
  });

  it("needs at least two characters", async () => {
    expect(await searchLeadsFor(" a ")).toEqual([]);
  });
});
