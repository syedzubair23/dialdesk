import { afterEach, describe, expect, it } from "vitest";
import { dbConfig } from "@/lib/db-config";

const saved = { ...process.env };

describe("dbConfig", () => {
  afterEach(() => { process.env = { ...saved }; });

  it("lets a localhost server go without a token", () => {
    process.env.TURSO_DATABASE_URL = "http://127.0.0.1:8080";
    delete process.env.TURSO_AUTH_TOKEN;
    expect(dbConfig()).toEqual({ url: "http://127.0.0.1:8080", authToken: undefined });
  });

  it("needs a token for a remote database", () => {
    process.env.TURSO_DATABASE_URL = "libsql://db.example.turso.io";
    delete process.env.TURSO_AUTH_TOKEN;
    expect(dbConfig()).toBeNull();
    process.env.TURSO_AUTH_TOKEN = "fake-token";
    expect(dbConfig()).toEqual({ url: "libsql://db.example.turso.io", authToken: "fake-token" });
  });

  it("reads the test variables with the TURSO_TEST prefix", () => {
    process.env.TURSO_TEST_DATABASE_URL = "http://localhost:8081";
    delete process.env.TURSO_TEST_AUTH_TOKEN;
    expect(dbConfig("TURSO_TEST")?.url).toBe("http://localhost:8081");
  });
});
