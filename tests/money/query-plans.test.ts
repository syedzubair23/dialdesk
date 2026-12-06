import { describe, expect, it } from "vitest";
import { hasTestDb } from "../db-env";
import { testDb } from "../fixtures/leads";
import { BALANCES_SQL } from "@/features/money/sql";

describe.skipIf(!hasTestDb)("customer balances never scan every lead", () => {
  it("starts from payments and done jobs and reaches leads by primary key", async () => {
    const rows = await testDb().all(`EXPLAIN QUERY PLAN ${BALANCES_SQL}`, [1]);
    const plan = rows.map((r) => String(r.detail)).join(" | ");
    expect(plan).not.toMatch(/\bSCAN (leads|l)\b/);
    expect(plan).toMatch(/SEARCH l USING INTEGER PRIMARY KEY/);
    expect(plan).toMatch(/ix_jobs_status|ix_jobs_lead/);
  });
});

describe.skipIf(!hasTestDb)("monthly collected total", () => {
  it("is driven by the received-date index", async () => {
    const rows = await testDb().all("EXPLAIN QUERY PLAN SELECT SUM(amount) FROM payments WHERE received_date >= ? AND received_date < ? AND amount > 0", ["2026-11-01", "2026-12-01"]);
    expect(rows.map((r) => String(r.detail)).join(" | ")).toMatch(/ix_payments_received/);
  });
});
