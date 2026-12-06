// Loads .env names into process.env for DB-backed tests (values never printed).
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { dbConfig } from "@/lib/db-config";

const file = path.resolve(__dirname, "../.env");
if (existsSync(file)) {
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^"|"$/g, "");
  }
}

// DB tests delete and rewrite whole tables, so they only ever run against TURSO_TEST_DATABASE_URL.
// App code reads TURSO_DATABASE_URL: point it at the test DB, or remove it so DB tests skip.
const test = dbConfig("TURSO_TEST");
if (test) {
  process.env.TURSO_DATABASE_URL = test.url;
  if (test.authToken) process.env.TURSO_AUTH_TOKEN = test.authToken; else delete process.env.TURSO_AUTH_TOKEN;
} else {
  delete process.env.TURSO_DATABASE_URL;
  delete process.env.TURSO_AUTH_TOKEN;
}

// Tests cover the Google sign-in path by default (fake values; nothing is ever sent to Google).
// Tests of the password-only setup delete these themselves.
process.env.GOOGLE_CLIENT_ID ??= "test-google-client-id";
process.env.GOOGLE_CLIENT_SECRET ??= "test-google-client-secret";
