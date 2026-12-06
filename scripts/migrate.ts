// Usage: npx tsx scripts/migrate.ts [--test]
import "./env";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { createClient } from "@tursodatabase/serverless/compat";
import { createAuth } from "../src/lib/auth-config";
import { migrateAuth } from "../src/lib/migrate";
import { dbSettings } from "./env";

async function main() {
  const { url, authToken, label } = dbSettings();
  const client = createClient({ url, authToken });
  await client.execute("CREATE TABLE IF NOT EXISTS _migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)");
  const done = new Set((await client.execute("SELECT name FROM _migrations")).rows.map((r) => String(r.name)));
  const dir = path.resolve(__dirname, "../db/migrations");
  for (const name of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    if (done.has(name)) continue;
    await client.executeMultiple(readFileSync(path.join(dir, name), "utf8"));
    await client.execute({ sql: "INSERT INTO _migrations VALUES (?, ?)", args: [name, new Date().toISOString()] });
    console.log(`applied ${name}`);
  }
  await migrateAuth(createAuth(client, { baseURL: "http://localhost", secret: "migration-only-secret-0000000000000" }));
  console.log(`${label}: migrations up to date`);
}

main().catch((e) => { console.error(`migrate failed: ${e instanceof Error ? e.message : e}`); process.exit(1); });
