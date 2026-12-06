// Usage: npm run notify [-- --test]
// Writes the daily time-based notifications for admins (see src/features/notifications/sweep.ts). Safe to re-run.
import "./env";
import { createClient } from "@tursodatabase/serverless/compat";
import { runSweep, type SweepClient } from "../src/features/notifications/sweep";
import { dbSettings } from "./env";

async function main() {
  const { label, ...config } = dbSettings();
  const counts = await runSweep(createClient(config) as unknown as SweepClient);
  console.log(`${label}: ${Object.entries(counts).map(([k, n]) => `${k} ${n}`).join(", ")}`);
}

main().catch((e) => { console.error(`notify failed: ${e instanceof Error ? e.message : e}`); process.exit(1); });
