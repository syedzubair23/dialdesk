import { describe, expect, it } from "vitest";
import { authErrorMessage } from "@/features/auth/messages";

describe("auth error messages", () => {
  it("google sign-in without invite is refused", () => {
    expect(authErrorMessage("signup_disabled")).toBe("This account has not been invited");
  });
  it("an invited person whose Google account could not be linked is not told they weren't invited", () => {
    expect(authErrorMessage("account_not_linked")).not.toBe("This account has not been invited");
    expect(authErrorMessage("account_not_linked")).toContain("Google");
  });
  it("unknown codes get a generic message", () => {
    expect(authErrorMessage("weird_internal_detail")).toBe("Sign-in failed. Try again.");
  });
});
