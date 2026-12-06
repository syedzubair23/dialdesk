import { beforeEach, afterAll, describe, expect, it } from "vitest";
import { hasTestDb } from "../db-env";
import { testDb } from "../fixtures/leads";
import { listNotifications, markAllRead, markRead, unreadCount } from "@/features/notifications/queries";

const AT = "2026-12-01T10:00:00.000Z";
const ids = ["ntf-u1", "ntf-u2"];

const cleanup = () => testDb().batch(["DELETE FROM notifications", ...ids.map((id) => ({ sql: "DELETE FROM user WHERE id = ?", args: [id] }))], "immediate");

async function add(user: string, n: number) {
  await testDb().batch(Array.from({ length: n }, (_, i) => ({
    sql: "INSERT INTO notifications (user_id, kind, title, href, created_at) VALUES (?, 'booking', ?, NULL, ?)",
    args: [user, `${user} #${i}`, new Date(Date.UTC(2026, 11, 1, 0, i)).toISOString()] })), "immediate");
}
async function reset() {
  await cleanup();
  await testDb().batch(ids.map((id) => ({
    sql: "INSERT INTO user (id, name, email, emailVerified, createdAt, updatedAt, role) VALUES (?, ?, ?, 1, ?, ?, 'caller')",
    args: [id, id, `${id}@x.test`, AT, AT] })), "immediate");
}

describe.skipIf(!hasTestDb)("notification reads", () => {
  beforeEach(reset);
  afterAll(async () => { if (hasTestDb) await cleanup(); });

  it("unreadCount counts only the user's unread rows and caps at 100", async () => {
    await add("ntf-u1", 105);
    await add("ntf-u2", 2);
    expect(await unreadCount("ntf-u2")).toBe(2);
    expect(await unreadCount("ntf-u1")).toBe(100);
  });

  it("listNotifications is newest first, at most 20 by default, and only that user's", async () => {
    await add("ntf-u1", 25);
    await add("ntf-u2", 3);
    const list = await listNotifications("ntf-u1");
    expect(list).toHaveLength(20);
    expect(list[0]).toMatchObject({ title: "ntf-u1 #24", kind: "booking", href: null, read: false });
    expect(list.map((i) => i.title)).toEqual(Array.from({ length: 20 }, (_, i) => `ntf-u1 #${24 - i}`));
    expect(await listNotifications("ntf-u2", 2)).toHaveLength(2);
  });

  it("markRead ignores another user's id", async () => {
    await add("ntf-u2", 1);
    const [item] = await listNotifications("ntf-u2");
    await markRead("ntf-u1", item.id, AT);
    expect(await unreadCount("ntf-u2")).toBe(1);
    await markRead("ntf-u2", item.id, AT);
    expect(await unreadCount("ntf-u2")).toBe(0);
    expect((await listNotifications("ntf-u2"))[0].read).toBe(true);
  });

  it("markAllRead leaves other users unread", async () => {
    await add("ntf-u1", 3);
    await add("ntf-u2", 2);
    await markAllRead("ntf-u1", AT);
    expect(await unreadCount("ntf-u1")).toBe(0);
    expect(await unreadCount("ntf-u2")).toBe(2);
  });
});
