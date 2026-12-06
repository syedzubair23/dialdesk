import { beforeAll, describe, expect, it } from "vitest";
import { hasTestDb, testClient } from "../db-env";
import { createAuth } from "@/lib/auth-config";
import { migrateAuth } from "@/lib/migrate";

const auth = hasTestDb ? createAuth(testClient(), { baseURL: "http://localhost:3000", secret: "test-only-secret-for-vitest-000000000000" }) : null;

describe.skipIf(!hasTestDb)("invite-only auth (test DB)", () => {
  beforeAll(async () => { await migrateAuth(auth!); });

  it("email sign-up is disabled", async () => {
    await expect(auth!.api.signUpEmail({ body: { email: `x${Date.now()}@example.com`, password: "long-password-123", name: "X" } }))
      .rejects.toMatchObject({ body: { code: "EMAIL_PASSWORD_SIGN_UP_DISABLED" } });
  });

  it("unknown email on forgot password gives the same response as a known one", async () => {
    const res = await auth!.api.requestPasswordReset({ body: { email: "nobody-here@example.com", redirectTo: "/reset-password" } });
    expect(res.status).toBe(true);
  });

  it("google provider refuses implicit sign-up when it is configured, and is off when it isn't", () => {
    const saved = { ...process.env };
    try {
      delete process.env.GOOGLE_CLIENT_ID;
      expect(createAuth(testClient()).options.socialProviders?.google).toBeUndefined();
      Object.assign(process.env, { GOOGLE_CLIENT_ID: "test-id", GOOGLE_CLIENT_SECRET: "test-secret" });
      expect(createAuth(testClient()).options.socialProviders?.google?.disableImplicitSignUp).toBe(true);
    } finally {
      process.env = saved;
    }
  });
});
