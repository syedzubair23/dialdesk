// Usage: npm run db:seed [-- --test | --force]
// Runs seed-dev, seed-demo and seed-samples in order with the same flags. Wipes demo-related tables: local databases only.
import { execFileSync } from "node:child_process";
import path from "node:path";

const flags = process.argv.slice(2);
for (const step of ["seed-dev", "seed-demo", "seed-samples"]) {
  execFileSync(process.execPath, ["--import", "tsx", path.join(__dirname, `${step}.ts`), ...flags], { stdio: "inherit" });
}
