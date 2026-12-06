import { afterEach, describe, expect, it } from "vitest";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { loadDevEnv } from "@/lib/dev-env";

const saved = { ...process.env };

describe("loadDevEnv", () => {
  afterEach(() => { process.env = { ...saved }; });

  it("reads .env from the given folder", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "devenv-"));
    writeFileSync(path.join(dir, ".env"), "TURSO_DATABASE_URL=http://127.0.0.1:8080\n");
    delete process.env.TURSO_DATABASE_URL;
    loadDevEnv(dir);
    expect(process.env.TURSO_DATABASE_URL).toBe("http://127.0.0.1:8080");
  });

  it("prints emails to the console instead of sending them, unless EMAIL_SINK says otherwise", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "devenv-"));
    writeFileSync(path.join(dir, ".env"), "");
    delete process.env.EMAIL_SINK;
    loadDevEnv(dir);
    expect(process.env.EMAIL_SINK).toBe("console");
    const optIn = mkdtempSync(path.join(tmpdir(), "devenv-"));
    writeFileSync(path.join(optIn, ".env"), "EMAIL_SINK=resend\n");
    delete process.env.EMAIL_SINK;
    loadDevEnv(optIn);
    expect(process.env.EMAIL_SINK).toBe("resend");
  });
});
