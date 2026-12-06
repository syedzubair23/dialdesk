// Usage: npm run db:seed (after seed-dev). Add -- --test for the test database.
// Demo data: workers, jobs, plans, reminders, payments and hand-overs around today,
// so every Schedule, Follow-ups, Workers, Money and lead screen has something to show.
import "./env";
import { createClient } from "@tursodatabase/serverless/compat";
import config from "../dialdesk.config";
import { addDays, localDate } from "../src/lib/dates";
import { seedDbSettings } from "./env";
import { demoWorkers } from "./demo-people";

// Same accounts as scripts/seed-dev.ts (importing it would run that script).
const DEV_USERS = [{ email: "admin@dialdesk.test" }, { email: "caller@dialdesk.test" }];

/** Today + offset days in the team's time zone. */
const day = (offset: number) => addDays(localDate(new Date()), offset);
const NOW = new Date().toISOString();
const WORKERS = demoWorkers();
const [CASH, OTHER = CASH] = config.payments.methods.map((m) => m.value);

async function main() {
  const { label, ...settings } = seedDbSettings();
  const db = createClient(settings);
  const one = async (sql: string, args: unknown[] = []) => (await db.execute({ sql, args: args as never })).rows[0];
  const run = (sql: string, args: unknown[] = []) => db.execute({ sql, args: args as never });

  const users = (await db.execute({ sql: "SELECT id, email FROM user WHERE email IN (?, ?)", args: DEV_USERS.map((u) => u.email) })).rows;
  const admin = String(users.find((u) => u.email === DEV_USERS[0].email)?.id ?? "");
  const caller = String(users.find((u) => u.email === DEV_USERS[1].email)?.id ?? "");
  const leads = (await db.execute("SELECT id FROM leads WHERE lead_key LIKE 'ref:DEMO-%' ORDER BY lead_key")).rows.map((r) => Number(r.id));
  if (!admin || !caller || leads.length < 30) throw new Error("Run scripts/seed-dev.ts first");

  for (const t of ["handovers", "payments", "job_events", "job_workers", "jobs", "service_plans", "worker_slots", "workers"]) await run(`DELETE FROM ${t}`);

  const w: number[] = [];
  for (const x of WORKERS) {
    const r = await one(`INSERT INTO workers (name, phone, id_number, area, region, daily_rate, notes, active, created_at, updated_at)
      VALUES (?,?,?,?,?,?,?,?,?,?) RETURNING id`, [x.name, x.phone, x.idNumber, x.area, x.region, x.rate,
      "inactive" in x && x.inactive ? "Moved away" : null, "inactive" in x && x.inactive ? 0 : 1, NOW, NOW]);
    w.push(Number(r.id));
    for (const d of x.days) for (const s of [1, 2]) await run("INSERT INTO worker_slots VALUES (?,?,?)", [r.id, d, s]);
  }

  // Leads 1–8 belong to the dev caller, 9–16 to the admin; the rest stay unowned.
  await run(`UPDATE leads SET owner_id = ?, status = 'contacted', lease_until = NULL WHERE id IN (${leads.slice(0, 8).join(",")})`, [caller]);
  await run(`UPDATE leads SET owner_id = ?, status = 'contacted', lease_until = NULL WHERE id IN (${leads.slice(8, 16).join(",")})`, [admin]);

  const job = async (lead: number, date: string, o: { slot?: number; status?: string; lead?: number; helpers?: number[];
    start?: string; mins?: number; price?: number; source?: string; confirmed?: boolean; done?: string; reason?: string }) => {
    const scheduled = (o.status ?? "backlog") === "assigned" || o.status === "done";
    const start = o.start ?? (scheduled ? (o.slot === 2 ? "13:00" : "09:00") : null);
    const r = await one(`INSERT INTO jobs (lead_id, scheduled_date, slot_id, start_time, duration_minutes, status, lead_worker_id, helpers_needed, price, source,
      created_by, confirmed_at, done_date, done_at, cancel_reason, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) RETURNING id`,
      [lead, date, o.slot ?? null, start, o.mins ?? 90, o.status ?? "backlog", o.lead ?? null, o.helpers?.length ?? 0, o.price ?? null, o.source ?? "booking",
        admin, o.confirmed === false ? null : NOW, o.done ?? null, o.done ? NOW : null, o.reason ?? null, NOW, NOW]);
    const id = Number(r.id);
    if (o.lead) await run("INSERT INTO job_workers VALUES (?,?,'lead')", [id, o.lead]);
    for (const h of o.helpers ?? []) await run("INSERT INTO job_workers VALUES (?,?,'helper')", [id, h]);
    await run("INSERT INTO job_events (job_id, user_id, kind, detail, created_at) VALUES (?,?,?,?,?)",
      [id, admin, "created", JSON.stringify({ source: o.source ?? "booking" }), NOW]);
    if (o.lead) await run("INSERT INTO job_events (job_id, user_id, kind, detail, created_at) VALUES (?,?,?,?,?)",
      [id, admin, "assigned", JSON.stringify({ slotId: o.slot, date, leadWorkerId: o.lead, helperIds: o.helpers ?? [] }), NOW]);
    if (o.done) await run("INSERT INTO job_events (job_id, user_id, kind, detail, created_at) VALUES (?,?,?,?,?)",
      [id, admin, "done", JSON.stringify({ doneDate: o.done }), NOW]);
    return id;
  };

  // This week on the schedule.
  const d1 = await job(leads[0], day(-3), { slot: 1, status: "done", lead: w[0], helpers: [w[1]], price: 450, done: day(-3) });
  const d2 = await job(leads[1], day(-2), { slot: 2, status: "done", lead: w[2], price: 300, done: day(-2) });
  const d3 = await job(leads[8], day(-1), { slot: 1, status: "done", lead: w[3], price: 600, done: day(-1) });
  await job(leads[2], day(-1), { slot: 2, status: "assigned", lead: w[0], price: 350 }); // needs confirming
  await job(leads[3], day(0), { slot: 1, status: "assigned", lead: w[0], helpers: [w[1]], price: 500 });
  await job(leads[9], day(0), { slot: 2, status: "assigned", lead: w[2], price: 250 });
  await job(leads[10], day(1), { slot: 1, status: "assigned", lead: w[3], price: 400 });
  await job(leads[4], day(2), { price: 300 }); // backlog this week
  await job(leads[11], day(12), { price: 280 }); // backlog later → Waiting list
  await job(leads[12], day(-4), { status: "cancelled", reason: "Weather", price: 300 });

  // Repeat plans: fixed plan with an unconfirmed next job soon, flexible plan due, snoozed plan.
  const plan = (lead: number, kind: string, interval: number, price: number, last: string, due: string, snooze?: string) =>
    run(`INSERT INTO service_plans (lead_id, kind, interval_days, price, last_service_date, next_due_date, active, snoozed_until,
      created_at, updated_at) VALUES (?,?,?,?,?,?,1,?,?,?)`, [lead, kind, interval, price, last, due, snooze ?? null, NOW, NOW]);
  await plan(leads[5], "fixed", 30, 350, day(-28), day(2));
  await job(leads[5], day(2), { price: 350, source: "plan", confirmed: false }); // "Confirm …" reminder
  await plan(leads[6], "flexible", 90, 400, day(-89), day(1)); // "… due" reminder
  await plan(leads[13], "flexible", 60, 300, day(-61), day(-1)); // overdue, admin's
  await plan(leads[7], "flexible", 90, 300, day(-90), day(0), day(5)); // snoozed — hidden until then
  await plan(leads[20], "fixed", 45, 500, day(-44), day(1)); // unowned → admin "Unowned" section
  await run(`UPDATE leads SET status = 'recurring' WHERE id IN (${[leads[5], leads[6], leads[13], leads[7], leads[20]].join(",")})`);

  // Do-not-call customer who still has a job.
  await run("UPDATE leads SET dnc = 1 WHERE id = ?", [leads[25]]);
  await job(leads[25], day(3), { price: 300 });

  // Money: worker-collected cash, an office payment, a part payment, a correction, a hand-over.
  const pay = (jobId: number | null, lead: number, amount: number, method: string, by: number | null, date: string, note?: string) =>
    run(`INSERT INTO payments (job_id, lead_id, amount, method, collected_by_worker_id, received_date, note, created_by, created_at)
      VALUES (?,?,?,?,?,?,?,?,?)`, [jobId, lead, amount, method, by, date, note ?? null, admin, NOW]);
  await pay(d1, leads[0], 450, CASH, w[0], day(-3));
  await pay(d2, leads[1], 200, CASH, w[2], day(-2)); // part paid
  await pay(d3, leads[8], 600, OTHER, null, day(-1));
  await pay(d3, leads[8], -50, OTHER, null, day(-1), "Refunded 50 for a missed item");
  await run("INSERT INTO handovers (worker_id, amount, received_by, received_date, note, created_at) VALUES (?,?,?,?,?,?)",
    [w[0], 300, admin, day(-1), "Evening cash drop", NOW]);

  console.log(`${label}: 5 workers, schedule jobs, 5 plans, reminders, a DNC job, payments and a hand-over`);
}

main().catch((e) => { console.error(`seed-demo failed: ${e instanceof Error ? e.message : e}`); process.exit(1); });
