import { describe, expect, it } from "vitest";
import { resolveUser, assertAdmin, Forbidden } from "@/lib/guard-core";

const session = (user: Record<string, unknown>) => ({ user: { id: "u1", name: "A", email: "a@x.pk", role: "caller", banned: false, ...user } });

describe("guard", () => {
  it("requireUser redirects without a session", () => {
    expect(resolveUser(null)).toBeNull();
  });
  it("banned user is rejected by requireUser", () => {
    expect(resolveUser(session({ banned: true }))).toBeNull();
  });
  it("returns the session user with role", () => {
    expect(resolveUser(session({ role: "admin" }))).toEqual({ id: "u1", name: "A", email: "a@x.pk", role: "admin" });
  });
  it("unknown role is treated as caller", () => {
    expect(resolveUser(session({ role: "user" }))?.role).toBe("caller");
  });
  it("requireAdmin forbids a caller", () => {
    expect(() => assertAdmin({ id: "u1", name: "A", email: "a@x.pk", role: "caller" })).toThrow(Forbidden);
  });
});
