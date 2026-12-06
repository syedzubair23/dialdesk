import { afterEach, describe, expect, it, vi } from "vitest";

const get = vi.fn();
vi.mock("@/lib/db", () => ({ db: () => ({ get }) }));
const { unreadCount } = await import("@/features/notifications/queries");

describe("the bell's reads never throw", () => {
  afterEach(() => { get.mockReset(); vi.restoreAllMocks(); });


  it("unreadCount returns 0 and logs when the query throws", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    get.mockRejectedValue(new Error("no such table: notifications"));
    expect(await unreadCount("u1")).toBe(0);
    expect(log).toHaveBeenCalledTimes(1);
    expect(String(log.mock.calls[0][0])).toContain("[unreadCount]");
  });
});
