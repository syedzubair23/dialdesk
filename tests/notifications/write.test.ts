import { beforeEach, afterAll, describe, expect, it } from "vitest";
import { hasTestDb } from "../db-env";
import { testDb } from "../fixtures/leads";
import { toAdmins, toUser, text, type Note, type Sql } from "@/features/notifications/write";

const AT = "2026-12-01T10:00:00.000Z";
const YES: Sql = { sql: "1 = 1", args: [] };
const NO: Sql = { sql: "1 = 0", args: [] };
const note: Note = { kind: "booking", title: text("Booked"), href: text("/admin/schedule?job=1") };
const ids = ["ntf-admin1", "ntf-admin2", "ntf-banned", "ntf-caller"];

const cleanup = () => testDb().batch(["DELETE FROM notifications", ...ids.map((id) => ({ sql: "DELETE FROM user WHERE id = ?", args: [id] }))], "immediate");

async function seedUsers() {
  await cleanup();
  const rows: [string, string, number][] = [["ntf-admin1", "admin", 0], ["ntf-admin2", "admin", 0], ["ntf-banned", "admin", 1], ["ntf-caller", "caller", 0]];
  await testDb().batch(rows.map(([id, role, banned]) => ({
    sql: "INSERT INTO user (id, name, email, emailVerified, createdAt, updatedAt, role, banned) VALUES (?, ?, ?, 1, ?, ?, ?, ?)",
    args: [id, id, `${id}@x.test`, AT, AT, role, banned] })), "immediate");
}
// Other users in the test DB are admins too, so only the fixtures' own rows are compared.
const recipients = async () => (await testDb().all("SELECT user_id FROM notifications ORDER BY user_id")).map((r) => String(r.user_id)).filter((id) => id.startsWith("ntf-"));
const run = (s: Sql) => testDb().run(s.sql, s.args);

describe.skipIf(!hasTestDb)("notification writes", () => {
  beforeEach(seedUsers);
  afterAll(async () => { if (hasTestDb) await cleanup(); });

  it("toAdmins inserts one row per active admin, skipping the actor and banned admins", async () => {
    await run(toAdmins(note, YES, AT, "ntf-admin1"));
    const mine = await recipients();
    expect(mine).toEqual(["ntf-admin2"]);
    const row = await testDb().get("SELECT kind, title, href, created_at, read_at FROM notifications WHERE user_id = 'ntf-admin2'");
    expect(row).toMatchObject({ kind: "booking", title: "Booked", href: "/admin/schedule?job=1", created_at: AT, read_at: null });
  });

  it("toAdmins inserts nothing when the condition is false", async () => {
    await run(toAdmins(note, NO, AT, "someone"));
    expect(await testDb().all("SELECT 1 FROM notifications")).toEqual([]);
  });

  it("title and href may be scalar subqueries with their own args, and href may be absent", async () => {
    await run(toAdmins({ kind: "booking", title: { sql: "(SELECT ? || ' booked')", args: ["Sana"] }, href: null }, { sql: "? = ?", args: [1, 1] }, AT, "ntf-admin1"));
    expect(await testDb().get("SELECT title, href FROM notifications WHERE user_id = 'ntf-admin2'")).toMatchObject({ title: "Sana booked", href: null });
  });

  it("toUser reaches one active person and skips NULL, banned and the actor", async () => {
    await run(toUser(text("ntf-caller"), note, YES, AT, "ntf-admin1"));
    expect(await recipients()).toEqual(["ntf-caller"]);
    await testDb().run("DELETE FROM notifications");
    await run(toUser({ sql: "NULL", args: [] }, note, YES, AT, "ntf-admin1"));
    await run(toUser(text("ntf-banned"), note, YES, AT, "ntf-admin1"));
    await run(toUser(text("ntf-caller"), note, YES, AT, "ntf-caller"));
    await run(toUser(text("ntf-caller"), note, NO, AT, "ntf-admin1"));
    expect(await recipients()).toEqual([]);
  });

  it("the same dedupeKey twice leaves one row", async () => {
    const keyed: Note = { ...note, dedupeKey: "overdue:7:2026-12-01" };
    await run(toUser(text("ntf-caller"), keyed, YES, AT, "x"));
    await run(toUser(text("ntf-caller"), keyed, YES, AT, "x"));
    expect(await recipients()).toEqual(["ntf-caller"]);
  });
});
