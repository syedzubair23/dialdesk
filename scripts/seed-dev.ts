// Usage: npm run db:seed (runs this, then seed-demo and seed-samples). Add -- --test for the test database.
// Demo data: an admin and a caller (fixed demo passwords) and 41 made-up leads, loaded through the real importer.
// Re-runnable: it resets the demo leads and the demo accounts' display names.
import "./env";
import { createClient } from "@tursodatabase/serverless/compat";
import { createAuth } from "../src/lib/auth-config";
import { importLeads, type ImportClient } from "../src/features/import/run";
import { seedDbSettings } from "./env";
import { DEV_NAMES, demoLead, demoRef, demoSecondSite } from "./demo-people";

export const DEV_USERS = [
  { email: "admin@dialdesk.test", name: DEV_NAMES.admin, role: "admin" as const },
  { email: "caller@dialdesk.test", name: DEV_NAMES.caller, role: "user" as const },
];
/** Local demo only. Never create these accounts on a deployed database. */
export const DEV_PASSWORD = "demo-password-change-me";

async function main() {
  const { label, ...config } = seedDbSettings();
  const client = createClient(config);
  const auth = createAuth(client, { baseURL: "http://localhost:3000", secret: "seed-only-secret-000000000000000000" });
  for (const u of DEV_USERS) {
    const exists = await client.execute({ sql: "SELECT 1 FROM user WHERE email = ?", args: [u.email] });
    if (!exists.rows.length) await auth.api.createUser({ body: { ...u, password: DEV_PASSWORD } });
    else await client.execute({ sql: "UPDATE user SET name = ? WHERE email = ?", args: [u.name, u.email] });
  }
  await importLeads(client as unknown as ImportClient, [...Array.from({ length: 40 }, (_, k) => demoLead(k + 1)), demoSecondSite()]);
  // Start every run from fresh, uncalled leads (an earlier session may have leased or booked some).
  await client.execute(`UPDATE leads SET status = 'new', owner_id = NULL, lease_until = NULL, next_follow_up_at = NULL,
    dnc = 0, wrong_number = 0 WHERE lead_key LIKE 'ref:DEMO-%'`);
  const admin = await client.execute({ sql: "SELECT id FROM user WHERE email = ?", args: [DEV_USERS[0].email] });
  const day = 86_400_000;
  for (const [i, offset, status] of [[3, -2 * day, "contacted"], [4, 0, "interested"], [5, day, "contacted"]] as const) {
    await client.execute({
      sql: "UPDATE leads SET owner_id = ?, status = ?, next_follow_up_at = ?, lease_until = NULL WHERE lead_key = ?",
      args: [String(admin.rows[0].id), status, new Date(Date.now() + offset).toISOString(), `ref:${demoRef(i)}`],
    });
  }
  console.log(`${label}: demo accounts ${DEV_USERS.map((u) => u.email).join(", ")} (password: ${DEV_PASSWORD}), 41 leads, 3 follow-ups`);
}

main().catch((e) => { console.error(`seed failed: ${e instanceof Error ? e.message : e}`); process.exit(1); });
