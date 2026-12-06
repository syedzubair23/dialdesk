import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ cookie: "old=1", "x-a": "b" }),
  cookies: async () => ({ toString: () => "better-auth.session_token=new" }),
}));
const { sessionHeaders } = await import("@/lib/session-headers");

describe("sessionHeaders", () => {
  it("uses the cookies as updated in this action, keeping other headers", async () => {
    const h = await sessionHeaders();
    expect(h.get("cookie")).toBe("better-auth.session_token=new");
    expect(h.get("x-a")).toBe("b");
  });
});
