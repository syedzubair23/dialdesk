import { describe, expect, it } from "vitest";
import { hasTestDb } from "../db-env";
import { testDb } from "../fixtures/leads";
import { pickNext } from "@/features/queue/queries";
import { listSql } from "@/features/leads/queries";

const caller = { id: "u1", name: "A", email: "a@x.pk", role: "caller" as const };
const admin = { ...caller, role: "admin" as const };

async function plan(sql: string, args: unknown[], rootOnly = false): Promise<string> {
  const rows = await testDb().all(`EXPLAIN QUERY PLAN ${sql}`, args);
  return rows.filter((r) => !rootOnly || Number(r.parent) === 0).map((r) => String(r.detail)).join(" | ");
}

describe.skipIf(!hasTestDb)("query plans stay cheap on 44k leads", () => {
  it("next-lead pick walks an index in score order (no full sort)", async () => {
    const p = await plan(pickNext(["MEPCO", "LESCO"]), ["2026-11-29T10:00:00Z", "MEPCO", "LESCO", "2026-11-29T10:00:00Z"]);
    expect(p).toMatch(/USING (COVERING )?INDEX ix_leads_claim/);
    expect(p).not.toMatch(/TEMP B-TREE/);
  });

  it("my leads list uses the owner index without a sort", async () => {
    const q = listSql(caller, { scope: "mine", region: "any", page: 1 });
    const p = await plan(q.sql, q.args, true);
    expect(p).toMatch(/ix_leads_owner_recent/);
    expect(p).not.toMatch(/TEMP B-TREE/);
  });

  it("all leads list uses the recent index without a sort", async () => {
    const q = listSql(admin, { scope: "all", region: "any", page: 1 });
    const p = await plan(q.sql, q.args, true);
    expect(p).toMatch(/ix_leads_recent/);
    expect(p).not.toMatch(/TEMP B-TREE/);
  });
});
