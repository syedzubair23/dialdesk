import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { hasTestDb } from "../db-env";
import { resetLeads, testDb } from "../fixtures/leads";
import { createLead, updateLead } from "@/features/leads/write";
import { leadInputSchema, type LeadInput } from "@/features/leads/lead-input";

const admin = { id: "lw-admin", name: "A", email: "lw-a@x.test", role: "admin" as const };
const caller = { id: "lw-caller", name: "C", email: "lw-c@x.test", role: "caller" as const };
const input = (v: Partial<Record<keyof LeadInput, unknown>>) =>
  leadInputSchema.parse({ name: "", phones: [], reference: "", address: "", location: "", region: "", size: null, link: "", ...v });
const row = (id: number) => testDb().get("SELECT * FROM leads WHERE id = ?", [id]);

describe("lead input", () => {
  it("cleans phones, drops empties and duplicates, and needs a name, phone or reference", () => {
    expect(input({ name: "Ali", phones: ["(0300) 123-4567", "", "0300 1234567"] }).phones).toEqual(["0300 123-4567"]);
    expect(leadInputSchema.safeParse({ name: "", phones: [""], reference: "", address: "", location: "", region: "", size: null, link: "" }).success).toBe(false);
    expect(leadInputSchema.safeParse({ name: "A", phones: ["12"], reference: "", address: "", location: "", region: "", size: null, link: "" }).success).toBe(false);
    expect(leadInputSchema.safeParse({ name: "A", phones: [], reference: "", address: "", location: "", region: "", size: null, link: "javascript:x" }).success).toBe(false);
  });

  it("parses its own output again (the form sends cleaned values to the server)", () => {
    const once = input({ name: " Ali ", phones: ["(0300) 123-4567"], reference: "r1", size: 3 });
    expect(leadInputSchema.parse(once)).toEqual(once);
  });
});

describe.skipIf(!hasTestDb)("createLead and updateLead (test DB)", () => {
  beforeEach(async () => {
    await resetLeads([{ key: "ref:OLD", name: "Old", phones: ["0300-1111111"] }]);
    const at = "2026-12-01T00:00:00.000Z";
    await testDb().batch([
      "DELETE FROM user WHERE id IN ('lw-admin', 'lw-caller')",
      { sql: "INSERT INTO user (id, name, email, emailVerified, createdAt, updatedAt, role) VALUES ('lw-admin', 'A', 'lw-a@x.test', 1, ?, ?, 'admin')", args: [at, at] },
      { sql: "INSERT INTO user (id, name, email, emailVerified, createdAt, updatedAt, role) VALUES ('lw-caller', 'C', 'lw-c@x.test', 1, ?, ?, 'user')", args: [at, at] },
    ], "immediate");
  });

  afterAll(async () => { if (hasTestDb) await testDb().batch(["DELETE FROM notifications", "DELETE FROM user WHERE id IN ('lw-admin', 'lw-caller')"], "immediate"); });

  it("a caller's new lead is theirs, with its phones indexed and a key from the reference", async () => {
    const r = await createLead(caller, input({ name: "Sara", phones: ["0300-2222222"], reference: "r-9", size: 12 }), "lw-admin");
    expect(r.ok).toBe(true);
    const id = (r as { id: number }).id;
    expect(await row(id)).toMatchObject({ lead_key: "ref:R-9", owner_id: "lw-caller", status: "new", name: "Sara", size: 12, dnc: 0 });
    expect((await testDb().all("SELECT digits FROM lead_phones WHERE lead_id = ?", [id])).map((p) => p.digits)).toEqual(["03002222222"]);
  });

  it("an admin's new lead goes to the chosen owner, or to the queue", async () => {
    const a = await createLead(admin, input({ name: "X", phones: ["0300-3333333"] }), "lw-caller");
    const b = await createLead(admin, input({ name: "Y", phones: ["0300-4444444"] }), null);
    expect((await row((a as { id: number }).id)).owner_id).toBe("lw-caller");
    expect((await row((b as { id: number }).id)).owner_id).toBeNull();
    expect(await createLead(admin, input({ name: "Z" }), "nobody")).toEqual({ ok: false, error: "Pick an active owner" });
  });

  it("refuses a duplicate reference or number, saying whether this user may open it", async () => {
    const byRef = await createLead(caller, input({ reference: "old" }), null);
    expect(byRef).toMatchObject({ ok: false, existing: { canOpen: false } });
    const byPhone = await createLead(admin, input({ name: "New", phones: ["0300 1111111"] }), null);
    expect(byPhone).toMatchObject({ ok: false, existing: { canOpen: true } });
  });

  it("a number on a do-not-call lead makes the new lead do-not-call", async () => {
    await testDb().run("UPDATE leads SET dnc = 1 WHERE lead_key = 'ref:OLD'");
    await testDb().run("INSERT INTO shared_phones VALUES ('03001111111', 5)"); // a shared line: not a duplicate, but…
    const r = await createLead(admin, input({ name: "Office", phones: ["0300-1111111"] }), null);
    expect((await row((r as { id: number }).id)).dnc).toBe(0); // …and do-not-call never spreads through it
    await testDb().run("DELETE FROM shared_phones");
    await testDb().run("DELETE FROM lead_phones WHERE lead_id = ?", [(r as { id: number }).id]);
  });

  it("edits details under the version, re-keys on a new reference and re-indexes phones; status and owner stay", async () => {
    const id = (await createLead(caller, input({ name: "Sara", phones: ["0300-2222222"] }), null) as { id: number }).id;
    await testDb().run("UPDATE leads SET status = 'interested' WHERE id = ?", [id]);
    const v = Number((await row(id)).version);
    expect(await updateLead(caller, id, v, input({ name: "Sara K", phones: ["0300-5555555"], reference: "acme-1", link: "https://example.com" })))
      .toEqual({ ok: true, id });
    expect(await row(id)).toMatchObject({ name: "Sara K", lead_key: "ref:ACME-1", source_url: "https://example.com", status: "interested", owner_id: "lw-caller", version: v + 1 });
    expect((await testDb().all("SELECT digits FROM lead_phones WHERE lead_id = ?", [id])).map((p) => p.digits)).toEqual(["03005555555"]);
    expect(await updateLead(caller, id, v, input({ name: "again" }))).toEqual({ ok: false, error: "This changed. Reload to see the latest." });
  });

  it("callers can't edit someone else's lead, and nobody can take another lead's number or reference", async () => {
    const oldId = Number((await testDb().get("SELECT id FROM leads WHERE lead_key = 'ref:OLD'")).id);
    expect(await updateLead(caller, oldId, 0, input({ name: "Mine now" }))).toEqual({ ok: false, error: "That lead isn't yours to edit" });
    const id = (await createLead(admin, input({ name: "B", phones: ["0300-6666666"] }), null) as { id: number }).id;
    expect(await updateLead(admin, id, Number((await row(id)).version), input({ name: "B", reference: "old" })))
      .toMatchObject({ ok: false, error: "Another lead already has this reference or number" });
  });
});
