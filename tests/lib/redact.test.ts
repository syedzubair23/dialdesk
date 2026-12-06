import { afterEach, describe, expect, it } from "vitest";
import { redact } from "@/lib/redact";

const FAKE = "test-only-not-a-real-credential-000";

describe("redact", () => {
  afterEach(() => { delete process.env.FAKE_API_KEY; delete process.env.SHORT_TOKEN; delete process.env.PLAIN_SETTING; });

  it("replaces secret env values", () => {
    process.env.FAKE_API_KEY = FAKE;
    expect(redact(`failed with ${FAKE} in header`)).toBe("failed with [redacted:FAKE_API_KEY] in header");
  });

  it("leaves short and non-secret values", () => {
    process.env.SHORT_TOKEN = "abc";
    process.env.PLAIN_SETTING = "visible-value-123";
    expect(redact("abc visible-value-123")).toBe("abc visible-value-123");
  });
});
