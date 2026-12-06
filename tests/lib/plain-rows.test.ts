import { describe, expect, it } from "vitest";
import { plainRows } from "@/lib/plain-rows";
import { hasTestDb, testClient } from "../db-env";

describe("plainRows", () => {
  it("rows become plain objects with enumerable column keys", async () => {
    const fake = { execute: async (stmt: unknown) => ({ stmt, columns: ["id", "name"], rows: [Object.assign([7, "A"], {})], rowsAffected: 0, lastInsertRowid: undefined }) };
    const r = await plainRows(fake).execute("select 1");
    expect({ ...r.rows[0] }).toEqual({ id: 7, name: "A" });
  });

  it.skipIf(!hasTestDb)("spreading a real row keeps the names", async () => {
    const r = await plainRows(testClient()).execute("select 1 as one, 'x' as two");
    expect({ ...r.rows[0] }).toEqual({ one: 1, two: "x" });
  });
});
