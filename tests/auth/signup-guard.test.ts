import { describe, expect, it } from "vitest";
import { allowUserCreate } from "@/lib/signup-guard";
import { createAuth } from "@/lib/auth-config";

describe("only admins create accounts", () => {
  it("admin create-user path is allowed", () => {
    expect(allowUserCreate({ path: "/admin/create-user" })).toBe(true);
  });
  it("google callback with requestSignUp is refused", () => {
    expect(allowUserCreate({ path: "/callback/:id" })).toBe(false);
    expect(allowUserCreate({ path: "/sign-in/social" })).toBe(false);
    expect(allowUserCreate({ path: "/sign-up/email" })).toBe(false);
  });
  it("no request context (scripts, internal calls) is refused", () => {
    expect(allowUserCreate(undefined)).toBe(false);
  });
  it("google provider cannot be talked into sign-up by the client", () => {
    const auth = createAuth({ execute: async () => ({ rows: [], columns: [] }) });
    expect(auth.options.socialProviders?.google?.disableSignUp).toBe(true);
    expect(typeof auth.options.databaseHooks?.user?.create?.before).toBe("function");
  });
});
