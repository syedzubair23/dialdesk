// Scripts read .env from the project folder (names only are ever printed). Real env vars win.
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { dbConfig } from "../src/lib/db-config";

const file = path.resolve(__dirname, "../.env");
if (existsSync(file)) {
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^"|"$/g, "");
  }
}

/** --test points a script at TURSO_TEST_DATABASE_URL instead of TURSO_DATABASE_URL. */
export function dbSettings() {
  const test = process.argv.includes("--test");
  const config = dbConfig(test ? "TURSO_TEST" : "TURSO");
  if (!config) throw new Error(`Set ${test ? "TURSO_TEST_DATABASE_URL" : "TURSO_DATABASE_URL"} in .env (and the auth token unless it is a localhost URL)`);
  return { ...config, label: test ? "test database" : "database" };
}

/**
 * For the demo seeds, which delete and rewrite tables: a localhost database, the test database (--test), or an explicit
 * --force for a remote one. Never point --force at a database with real data.
 */
export function seedDbSettings() {
  const settings = dbSettings();
  const local = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?/.test(settings.url);
  if (!local && !process.argv.includes("--test") && !process.argv.includes("--force")) {
    throw new Error("Demo seeds wipe data: they run on a localhost database, with --test, or with --force on a remote one");
  }
  return settings;
}
