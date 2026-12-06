// Usage: npm run import -- <file.csv|file.json> [--dry-run] [--test]
// Adds new leads and updates existing ones (matched by reference, else first phone). See README "Importing leads".
import "./env";
import { readFileSync } from "node:fs";
import { createClient } from "@tursodatabase/serverless/compat";
import { parseCsv, parseJson } from "../src/features/import/parse";
import { importLeads, notifyAdmins, type ImportClient } from "../src/features/import/run";
import { dbSettings } from "./env";

async function main() {
  const file = process.argv.slice(2).find((a) => !a.startsWith("--"));
  if (!file) throw new Error("Give a .csv or .json file");
  const textIn = readFileSync(file, "utf8");
  const parsed = file.toLowerCase().endsWith(".json") ? parseJson(textIn) : parseCsv(textIn);
  if (parsed.unknownColumns.length) console.log(`ignored columns: ${parsed.unknownColumns.join(", ")}`);
  for (const e of parsed.errors.slice(0, 20)) console.log(`skipped line ${e.line}: ${e.message}`);
  if (parsed.errors.length > 20) console.log(`...and ${parsed.errors.length - 20} more skipped lines`);
  console.log(`${parsed.rows.length} rows ready, ${parsed.errors.length} skipped`);
  if (process.argv.includes("--dry-run")) return;
  const { label, ...config } = dbSettings();
  const client = createClient(config) as unknown as ImportClient;
  const summary = await importLeads(client, parsed.rows);
  await notifyAdmins(client, summary.inserted);
  console.log(`${label}: ${summary.inserted} new, ${summary.updated} updated, ${summary.merged} duplicate rows merged`);
}

main().catch((e) => { console.error(`import failed: ${e instanceof Error ? e.message : e}`); process.exit(1); });
