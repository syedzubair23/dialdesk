import { beforeEach, describe, expect, it } from "vitest";
import { hasTestDb, testClient } from "../db-env";
import { resetLeads, testDb } from "../fixtures/leads";
import { parseCsv } from "@/features/import/parse";
import { importLeads, notifyAdmins, type ImportClient } from "@/features/import/run";

const client = () => testClient() as unknown as ImportClient;
const run = (csv: string) => importLeads(client(), parseCsv(csv).rows);
const lead = (key: string) => testDb().get("SELECT * FROM leads WHERE lead_key = ?", [key]);

describe.skipIf(!hasTestDb)("importLeads (test DB)", () => {
  beforeEach(async () => { await resetLeads([]); });

  it("inserts, then on a re-import updates in place without duplicates", async () => {
    expect(await run("ref,name,phone,size\nR1,Ali,0300-1111111,10\nR2,Sara,0300-2222222,\n"))
      .toEqual({ inserted: 2, updated: 0, merged: 0 });
    expect(await run("ref,name,phone,city\nR1,Ali Khan,0300-3333333,Austin\n")).toEqual({ inserted: 0, updated: 1, merged: 0 });
    const r1 = await lead("ref:R1");
    expect(r1.name).toBe("Ali Khan");
    expect(JSON.parse(String(r1.phones))).toEqual(["0300-1111111", "0300-3333333"]);
    expect(r1.size).toBe(10); // an empty cell never wipes a value
    expect(r1.site_location).toBe("Austin");
    const phones = await testDb().all("SELECT digits FROM lead_phones WHERE lead_id = ? ORDER BY digits", [r1.id]);
    expect(phones.map((p) => p.digits)).toEqual(["03001111111", "03003333333"]);
    expect(Number((await testDb().get("SELECT COUNT(*) AS n FROM leads")).n)).toBe(2);
  });

  it("merges rows of the same lead within one file", async () => {
    expect(await run("phone,name\n0300-1111111,Ali\n0300 1111111,Ali K\n")).toEqual({ inserted: 1, updated: 0, merged: 1 });
    expect((await lead("tel:03001111111")).name).toBe("Ali K");
  });

  it("never touches what the CRM owns: status, owner, follow-up", async () => {
    await run("ref,name\nR1,Ali\n");
    await testDb().run("UPDATE leads SET status = 'interested', owner_id = 'u1', next_follow_up_at = '2030-01-01T00:00:00Z' WHERE lead_key = 'ref:R1'");
    await run("ref,name\nR1,Ali Khan\n");
    expect(await lead("ref:R1")).toMatchObject({ status: "interested", owner_id: "u1", next_follow_up_at: "2030-01-01T00:00:00Z", name: "Ali Khan" });
  });

  it("a new lead sharing a do-not-call number is do-not-call too, unless the number is shared by many", async () => {
    await run("ref,phone\nBLOCK,0300-9999999\n");
    await testDb().run("UPDATE leads SET dnc = 1 WHERE lead_key = 'ref:BLOCK'");
    await run("ref,phone\nNEW,0300-9999999\n");
    expect((await lead("ref:NEW")).dnc).toBe(1);
    const many = Array.from({ length: 5 }, (_, i) => `S${i},0300-7777777`).join("\n");
    await run(`ref,phone\n${many}\n`);
    await testDb().run("UPDATE leads SET dnc = 1 WHERE lead_key = 'ref:S0'");
    await run("ref,phone\nS9,0300-7777777\n");
    expect((await lead("ref:S9")).dnc).toBe(0);
    expect(Number((await testDb().get("SELECT lead_count FROM shared_phones WHERE digits = '03007777777'")).lead_count)).toBeGreaterThanOrEqual(5);
  });

  it("uses the file's score, else ranks by size", async () => {
    await run("ref,size,score\nA,100,\nB,1,\nC,1,999\n");
    const order = await testDb().all("SELECT lead_key FROM leads ORDER BY score DESC");
    expect(order.map((r) => r.lead_key)).toEqual(["ref:C", "ref:A", "ref:B"]);
  });

  it("tells active admins how many new leads arrived", async () => {
    const at = "2026-12-01T10:00:00.000Z";
    await testDb().batch([
      "DELETE FROM notifications", "DELETE FROM user WHERE id IN ('imp-admin', 'imp-caller')",
      { sql: "INSERT INTO user (id, name, email, emailVerified, createdAt, updatedAt, role) VALUES ('imp-admin', 'A', 'imp-a@x.test', 1, ?, ?, 'admin')", args: [at, at] },
      { sql: "INSERT INTO user (id, name, email, emailVerified, createdAt, updatedAt, role) VALUES ('imp-caller', 'C', 'imp-c@x.test', 1, ?, ?, 'user')", args: [at, at] },
    ], "immediate");
    await notifyAdmins(client(), 3, new Date(at));
    const rows = await testDb().all("SELECT user_id, title FROM notifications WHERE kind = 'leads_imported' AND user_id LIKE 'imp-%'");
    expect(rows.map((r) => [r.user_id, r.title])).toEqual([["imp-admin", "3 new leads imported"]]);
    await testDb().batch(["DELETE FROM notifications", "DELETE FROM user WHERE id IN ('imp-admin', 'imp-caller')"], "immediate");
  });
});
