import { describe, expect, it } from "vitest";
import { hasTestDb } from "../db-env";
import { testDb } from "../fixtures/leads";
import { COUNT_SQL, LIST_SQL } from "@/features/follow-ups/sql";

const ARGS = ["u1", 1, "2026-11-29", "2026-11-29T18:59:59.999Z", 3];

describe.skipIf(!hasTestDb)("follow-up query plans never scan every lead", () => {
  for (const [name, sql] of [["list", LIST_SQL], ["count", COUNT_SQL]] as const) {
    it(`${name}: leads, jobs and plans are reached by index or primary key`, async () => {
      const rows = await testDb().all(`EXPLAIN QUERY PLAN ${sql}`, ARGS);
      const plan = rows.map((r) => String(r.detail)).join(" | ");
      expect(plan).not.toMatch(/\bSCAN (leads|l|jobs|j|service_plans|p2)\b/);
      expect(plan).toMatch(/ix_leads_followup/);
      expect(plan).toMatch(/ix_plans_due/);
      expect(plan).toMatch(/ix_jobs_status/);
    });
  }
});
