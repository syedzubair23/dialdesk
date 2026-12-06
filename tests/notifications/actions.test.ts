import { beforeEach, describe, expect, it, vi } from "vitest";

const listNotifications = vi.fn(async () => [{ id: 1, kind: "booking", title: "t", href: null, createdAt: "x", read: false }]);
const markRead = vi.fn(async () => {});
const markAllRead = vi.fn(async () => {});
const limit = vi.fn(async () => true);
vi.mock("@/lib/auth", () => ({ getAuth: () => ({}) }));
vi.mock("@/lib/guard", () => ({ requireUser: async () => ({ id: "u1", name: "Z", email: "z@x.pk", role: "caller" }) }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: limit }));
vi.mock("@/features/notifications/queries", () => ({ listNotifications, markRead, markAllRead }));
const { loadNotifications, readNotification, readAllNotifications } = await import("@/features/notifications/actions");

describe("notification actions", () => {
  beforeEach(() => { vi.clearAllMocks(); limit.mockResolvedValue(true); });

  it("lists only the session user's rows, rate limited per user", async () => {
    expect(await loadNotifications()).toHaveLength(1);
    expect(listNotifications).toHaveBeenCalledWith("u1");
    expect(limit).toHaveBeenCalledWith("notifications:u1", 60, 60_000);
  });

  it("marks one row read for the session user only", async () => {
    expect(await readNotification(7)).toEqual({ ok: true });
    expect(markRead).toHaveBeenCalledWith("u1", 7, expect.any(String));
  });

  it("rejects a bad id", async () => {
    expect((await readNotification("7; DROP")).ok).toBe(false);
    expect((await readNotification(-1)).ok).toBe(false);
    expect(markRead).not.toHaveBeenCalled();
  });

  it("marks all read for the session user", async () => {
    expect(await readAllNotifications()).toEqual({ ok: true });
    expect(markAllRead).toHaveBeenCalledWith("u1", expect.any(String));
  });

  it("stops when rate limited", async () => {
    limit.mockResolvedValue(false);
    expect((await readAllNotifications()).ok).toBe(false);
    expect(await loadNotifications()).toBeNull();
    expect(markAllRead).not.toHaveBeenCalled();
  });
});
