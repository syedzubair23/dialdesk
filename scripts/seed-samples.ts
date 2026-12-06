// Usage: npm run db:seed (after seed-dev and seed-demo). Add -- --test for the test database.
// Demo data: call history and bell notifications for both demo accounts, on top of seed-demo. Re-runnable: it replaces what it wrote.
import "./env";
import { createClient } from "@tursodatabase/serverless/compat";
import config from "../dialdesk.config";
import { seedDbSettings } from "./env";
import { DEV_NAMES, demoLead, demoRef } from "./demo-people";

const DEV_ADMIN = "admin@dialdesk.test";
const DEV_CALLER = "caller@dialdesk.test";
const { noun, plural } = config.service;

const NOTES = ["Asked to call after lunch", "Wants a quote first", "Partner decides, call in the evening", "Used another company last year"];
/** "Tue 8 Dec" for today + offset days, in the team time zone. */
const dayLabel = (offset: number) => new Date(Date.now() + offset * 86_400_000)
  .toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: config.timeZone }).replace(",", "");

async function main() {
  const { label, ...settings } = seedDbSettings();
  const db = createClient(settings);
  const one = async (sql: string, args: unknown[] = []) => (await db.execute({ sql, args: args as never })).rows[0];
  const all = async (sql: string, args: unknown[] = []) => (await db.execute({ sql, args: args as never })).rows;
  const run = (sql: string, args: unknown[] = []) => db.execute({ sql, args: args as never });

  const admin = String((await one("SELECT id FROM user WHERE email = ?", [DEV_ADMIN]))?.id ?? "");
  const caller = String((await one("SELECT id FROM user WHERE email = ?", [DEV_CALLER]))?.id ?? "");
  if (!admin || !caller) throw new Error("Run scripts/seed-dev.ts first");
  if (!(await one("SELECT 1 AS x FROM workers LIMIT 1"))) throw new Error("Run scripts/seed-demo.ts first");

  const ago = (min: number) => new Date(Date.now() - min * 60_000).toISOString();
  const job = async (name: string) => await one(
    "SELECT j.id, l.id AS lead FROM jobs j JOIN leads l ON l.id = j.lead_id WHERE l.lead_key = ? ORDER BY j.id DESC LIMIT 1", [name]);
  const [j3, j5, j12, j26] = await Promise.all([3, 5, 12, 26].map((i) => job(`ref:${demoRef(i)}`)));
  const [n3, n5, n12, n26] = [3, 5, 12, 26].map((i) => demoLead(i).name ?? "A customer");
  const toJob = (j: Record<string, unknown> | undefined) => (j ? `/admin/schedule?job=${j.id}` : null);
  const toLead = (j: Record<string, unknown> | undefined) => (j ? `/leads/${j.lead}` : null);

  // Bell: unread and read items of every kind each role gets.
  await run("DELETE FROM notifications WHERE user_id IN (?, ?)", [admin, caller]);
  const notes: [string, string, string, string | null, number, boolean][] = [
    [admin, "booking", `${DEV_NAMES.caller} booked a ${noun} for ${n5} (${dayLabel(2)})`, toJob(j5), 25, false],
    [admin, "unassigned_soon", `2 ${plural} today or tomorrow have no worker yet`, "/admin/schedule?view=day", 180, false],
    [admin, "overdue", `${n3}'s ${noun} on ${dayLabel(-1)} wasn't marked Done`, toJob(j3), 185, false],
    [admin, "dnc_open_job", `${n26} is do-not-call but has an open job`, toJob(j26), 300, false],
    [admin, "leads_imported", "37 new leads imported", "/leads?scope=all&region=any&status=new", 1500, true],
    [caller, "leads_moved", "An admin gave you 3 leads", "/leads", 40, false],
    [caller, "booked_job_changed", `${n12}'s ${noun} moved to ${dayLabel(12)}`, toLead(j12), 200, false],
    [caller, "booked_job_changed", `${n5}'s ${noun} was cancelled (Weather)`, toLead(j5), 2000, true],
  ];
  for (const [user, kind, title, href, min, read] of notes) {
    await run("INSERT INTO notifications (user_id, kind, title, href, created_at, read_at) VALUES (?, ?, ?, ?, ?, ?)",
      [user, kind, title, href, ago(min), read ? ago(min - 5) : null]);
  }

  // Call history: each owned lead has 2–4 calls that tell one story and end where its status says.
  const owned = await all(`SELECT id, owner_id, status FROM leads WHERE owner_id IS NOT NULL AND lead_key LIKE 'ref:DEMO-%'
    ORDER BY id`);
  await run("DELETE FROM calls WHERE lead_id IN (SELECT id FROM leads WHERE lead_key LIKE 'ref:DEMO-%')");
  const STORY: Record<string, string[][]> = {
    contacted: [["no_answer", "call_back"], ["no_answer", "no_answer", "call_back"], ["call_back", "no_answer"], ["no_answer", "call_back", "no_answer", "call_back"]],
    interested: [["no_answer", "call_back", "interested"]],
    recurring: [["no_answer", "interested", "booked"], ["call_back", "booked"]],
  };
  let i = 0;
  for (const [n, lead] of owned.entries()) {
    const options = STORY[String(lead.status)] ?? STORY.contacted;
    const story = options[n % options.length];
    const last = n % 5; // a few leads were called today, the rest over the past days
    for (const [k, outcome] of story.entries()) {
      const daysAgo = last + (story.length - 1 - k) * (2 + (n % 3));
      await run("INSERT INTO calls (lead_id, user_id, outcome, note, created_at) VALUES (?, ?, ?, ?, ?)",
        [lead.id, lead.owner_id, outcome, k === story.length - 1 && n % 3 === 0 ? NOTES[n % NOTES.length] : null,
          ago(daysAgo * 1440 + 40 + ((n * 47 + k * 23) % 360))]);
      i++;
    }
  }

  console.log(`${label}: ${notes.length} notifications, ${i} calls`);
}

main().catch((e) => { console.error(`seed-samples failed: ${e instanceof Error ? e.message : e}`); process.exit(1); });
