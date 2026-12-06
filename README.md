<div align="center">

<img src="src/app/icon.svg" width="72" height="72" alt="" />

# Dialdesk

**A calling CRM for small sales and field-service teams.**
Import a list of leads, let your callers work through it one call at a time, book jobs on a shared calendar,
send workers out, and track who has paid.

</div>

https://github.com/user-attachments/assets/cf8b6d7a-59d9-4dfa-a0b0-1c22f6fc0511

<p align="center"><sub>Video not playing? <a href="docs/media/dialdesk-demo.mp4">Open the 75-second demo</a>.</sub></p>

---

## Contents

- [What it does](#what-it-does)
- [Who it is for](#who-it-is-for)
- [Quick start (local, 5 minutes)](#quick-start-local-5-minutes)
- [Make it yours: `dialdesk.config.ts`](#make-it-yours-dialdeskconfigts)
- [Getting your leads in](#getting-your-leads-in)
- [How a team uses it day to day](#how-a-team-uses-it-day-to-day)
- [Deploying to production](#deploying-to-production)
- [Environment variables](#environment-variables)
- [Commands](#commands)
- [How it is built](#how-it-is-built)
- [Tests](#tests)
- [Security notes](#security-notes)
- [FAQ](#faq)
- [License](#license)

## What it does

| | |
|---|---|
| **Call queue** | A caller presses **Next lead** and gets the best lead nobody has called yet. The lead is reserved for them for 30 minutes, so two callers never ring the same person. Numbers already called or blocked on another lead are skipped. |
| **One-tap calling** | Call or WhatsApp from the card, log the outcome (No answer, Call back, Interested, Booked, Not interested, Wrong number, Do not call), and the next follow-up is set for you. |
| **Follow-ups** | Call-backs, repeat-service reminders and jobs to confirm show up on their day for the right person. |
| **Leads** | A searchable, sortable table with filters (status, region, size, owner, follow-up date, phone), a column picker, bulk reassign, and a privacy mode that masks phone numbers when you share your screen. |
| **Add and edit leads** | Anyone can add a lead from a form (several phone numbers, region, size, location, reference, link) and edit its details later. A phone number or reference that already exists is refused, with a link to the existing lead. |
| **Import** | Upload a CSV or JSON file from the admin screen (or run `npm run import`). Leads are matched by your reference or their phone number, so re-importing a file updates leads in place instead of duplicating them. |
| **Schedule** | Day and week calendar. Drag waiting jobs onto a time, drag or resize to reschedule, assign a lead worker and helpers, and send them the job by WhatsApp. |
| **Repeat service** | Fixed or flexible repeat plans (every N days) that book or remind the next visit on their own. |
| **Workers** | Your field crew (no login needed): areas, region, daily rate, working days and the days they actually worked. |
| **Money** | Prices per job, payments (with optional receipt photos), cash held by workers, hand-overs, and who still owes you. |
| **Team** | Invite-only sign-in (password, optionally Google). Admins see everything; callers see only their own leads. |
| **Numbers** | Calls per caller today, daily call volume, outcomes and the pipeline by status. |
| **Notifications** | A bell for bookings, moved jobs, overdue jobs, unassigned jobs, do-not-call conflicts and new imports. A daily check runs on its own; admins choose what it looks for and from what hour, see when it last ran, and can run it now. |
| **Phones** | Works as a phone web app, because callers often work from their phone. |

<table>
  <tr>
    <td width="50%"><img src="docs/media/leads.webp" alt="All leads table with filters" /></td>
    <td width="50%"><img src="docs/media/schedule-week.webp" alt="Week calendar with a backlog of jobs" /></td>
  </tr>
  <tr>
    <td><img src="docs/media/lead-detail.webp" alt="One lead: call card, jobs, payments and call history" /></td>
    <td><img src="docs/media/money.webp" alt="Money: cash held by workers and customers owing" /></td>
  </tr>
  <tr>
    <td><img src="docs/media/import.webp" alt="Import leads from a CSV or JSON file" /></td>
    <td><img src="docs/media/add-lead.webp" alt="Add a lead by hand" /></td>
  </tr>
  <tr>
    <td><img src="docs/media/follow-ups.webp" alt="Follow-ups for today" /></td>
    <td><img src="docs/media/settings-notify.webp" alt="Daily notifications settings" /></td>
  </tr>
</table>

## Who it is for

Any team that works through a list of people by phone and then sends someone out:

- **Home services**: cleaning (solar panels, windows, gutters), pest control, HVAC servicing, landscaping.
- **Installers**: solar, security systems, internet, water filters, booking site surveys or demos.
- **Sales teams** calling a lead list to book meetings, demos or visits.
- **Clinics, schools, gyms** following up enquiries and booking appointments.

Dialdesk started as an internal tool for a solar-panel cleaning business. Everything specific to that business now
lives in one config file, so the words on screen ("region", "size", "visit"), the time zone, currency and phone rules
fit whatever you do.

## Quick start (local, 5 minutes)

You need **Node.js 20.9+** and **Docker** (for a local database). No cloud accounts are needed to try it.

```bash
git clone https://github.com/syedzubair23/dialdesk.git
cd dialdesk
npm install

# 1. A local libSQL (SQLite) database on port 8080
docker run -d --name dialdesk-db -p 8080:8080 ghcr.io/tursodatabase/libsql-server:latest

# 2. Settings
cp .env.example .env
#    then set BETTER_AUTH_SECRET in .env to 32+ random characters, for example the output of:
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"

# 3. Tables, then demo data (2 accounts, 41 leads, workers, jobs, payments)
npm run db:migrate
npm run db:seed

# 4. Run it
npm run dev
```

Open <http://localhost:3000> and sign in:

| Account | Email | Password |
|---|---|---|
| Admin | `admin@dialdesk.test` | `demo-password-change-me` |
| Caller | `caller@dialdesk.test` | `demo-password-change-me` |

These demo accounts are for your machine only. `npm run db:seed` refuses to run against a remote database unless you
pass `--force`, because it wipes demo tables.

> **No Docker?** The [Turso CLI](https://docs.turso.tech/cli/introduction) runs the same server with
> `turso dev --db-file dialdesk.db --port 8080`. Any libSQL server works; a `localhost` URL needs no token.

### Start with your own data instead

Skip `npm run db:seed`, create your own admin, then bring leads in (see [Getting your leads in](#getting-your-leads-in)):

```bash
npm run create-admin -- you@example.com "Your Name"   # prints a temporary password once
npm run import -- path/to/leads.csv                    # or Admin → Import, or Add lead in the app
```

## Make it yours: `dialdesk.config.ts`

Everything business-specific is in [`dialdesk.config.ts`](dialdesk.config.ts) at the project root. It is checked when the
app starts, so a typo fails loudly. It holds no secrets, because it is sent to the browser.

| Setting | What it changes | Example |
|---|---|---|
| `appName`, `tagline` | Sidebar, page titles, invite and reset emails | `"Acme Leads"` |
| `timeZone` | What "today", follow-up times, the schedule and daily numbers mean. Handles daylight saving. `NEXT_PUBLIC_TIME_ZONE` overrides it. | `"Europe/London"` |
| `locale` | Number formatting | `"en-GB"` |
| `currency.prefix` | Money everywhere (whole units, no cents) | `"£"`, `"Rs"`, `"$"` |
| `phone.countryCode` | Added to local numbers for `tel:` and WhatsApp links | `"44"` |
| `phone.trunkPrefix` | Dropped before the country code (`0` in the UK, Pakistan, India...) | `"0"` |
| `phone.mobilePattern` | Which numbers can get WhatsApp and be a worker's phone (a regex on the digits), or `null` for any 7–15 digits | `/^07\d{9}$/` |
| `region` | The label and fixed list used to split leads, the queue, workers and the schedule | `{ label: "Territory", options: ["North", "South"] }` |
| `size` | The one number per lead you rank by: label, unit, slider stops and filter presets | `{ label: "System size", unit: "kW" }` |
| `service` | What a booked job is called on screen and in messages | `{ noun: "install", plural: "installs" }` |
| `worker` | The optional ID field on a worker | `{ idLabel: "Licence no.", idFormat: "free" }` |
| `payments.methods` | How customers pay. `value` is stored, so never rename one once used. | `[{ value: "cash", label: "Cash" }, ...]` |

The logo is [`src/components/logo-mark.tsx`](src/components/logo-mark.tsx); `src/app/icon.svg` must match it (a test checks).
Colours and type are in [`src/app/globals.css`](src/app/globals.css).

Working hours, time slots, repeat-plan defaults, snooze choices and cancel reasons are not in the file: admins change
them in the app under **Settings**.

## Getting your leads in

There are two ways, and both follow the same rules (duplicates, phone formats, do-not-call):

- **Import a file** (admins): a CSV or JSON export from a spreadsheet, a web form, another CRM, a directory. Best for many leads.
- **Add lead** (everyone): the button on **My leads** / **All leads** opens a form for one lead. A caller's new lead is
  theirs to call; an admin picks an owner or leaves it in the call queue. **Edit details** on a lead page uses the same
  form (admins: any lead; callers: their own). Status, owner, follow-ups and call history are never changed by it.

Dialdesk never fetches data from outside links on its own: leads arrive only through these two doors. A lead's **link**
is just stored and shown.

### Importing a file

Upload from **Admin → Import** (up to 4 MB). It checks the file first and lists problems by line before anything is
written. Or use the command line for any size:

```bash
npm run import -- leads.csv --dry-run   # check only
npm run import -- leads.csv             # write
npm run import -- leads.json            # a JSON array of objects works too
```

A ready-made example: [`public/sample-leads.csv`](public/sample-leads.csv) (also downloadable from the Import page).

**Columns.** All are optional, but every row needs a name, a phone or a reference. Header case, spaces, dashes and
underscores don't matter. Columns Dialdesk doesn't know are listed and ignored.

| Column | Also accepted | What it is |
|---|---|---|
| `reference` | `ref`, `id`, `external_id`, `customer_id`, `account_number` | Your own id. The best match key. |
| `name` | `full_name`, `contact`, `company`, `business` | Person or business name |
| `phones` | `phone`, `mobile`, `tel`, `phone_1`, `phone_2`, ... | One or more numbers; separate several with `;` or `\|`, or use several columns |
| `address` | `mailing_address`, `street` | Mailing address |
| `location` | `site_location`, `site`, `city`, `area` | Where the work happens |
| `region` | `territory`, `zone`, `state` | One of your configured regions |
| `size` | `kw`, `value`, `amount`, `seats` | A number; bigger ranks higher in the queue |
| `first_seen`, `last_seen` | `since`, `created_date`, `updated_date` | `YYYY-MM-DD` |
| `score` | `priority` | Queue order; higher is called first. Without it, leads rank by size. |
| `link` | `url`, `website`, `profile` | An `http(s)` link shown on the lead |

**How matching works** (for imports and the Add lead form). A lead's key is its `reference`; without one, its first phone number; without either, its name
and address. Re-importing a lead updates its details: empty cells never erase a value, and new phone numbers are
added to the old ones. Its status, owner, follow-ups, calls, jobs and payments are never touched. If a new number
belongs to a lead marked **Do not call**, the new lead is marked too, unless the number is shared by 5 or more leads
(an office or agent line).

Admins get a bell notification with the number of new leads. To load leads from another system on a schedule, run
`npm run import` from a cron job or CI with that system's export.

## How a team uses it day to day

1. **The admin sets up**: create your account (`npm run create-admin`), adjust **Settings** (hours, slots, repeat
   plans), add **Workers**, and invite callers under **Callers** (they get an email with a link to set a password).
2. **Leads come in** through **Import**, or one at a time with **Add lead**.
3. **Callers work the queue**: **Next lead** → call → log the outcome. *Call back* and *Interested* schedule a
   follow-up; *Booked* creates a job in the backlog; *Do not call* blocks the person (and their number on other leads).
4. **Follow-ups** shows each person what is due today: call-backs, repeat-service reminders and jobs to confirm.
5. **The admin schedules**: on **Schedule**, drag backlog jobs onto a time and assign a lead worker and helpers. The
   job slip goes to the worker on WhatsApp.
6. **After the job**: mark it **Done** and record the payment (cash with a worker, or paid to the office). Repeat plans
   book or remind the next visit.
7. **Money** shows the cash each worker holds until they hand it over, and the customers who still owe.
8. **Numbers** shows the team's calls and the pipeline.

Roles: **admins** see and change everything. **Callers** see their own leads, the queue and their follow-ups.
Workers have no login.

## Deploying to production

The reference setup runs on free tiers: **Vercel** (app), **Turso** (database) and **Resend** (email). Any Node host and
any libSQL server work too.

1. **Database.** Create a Turso database and a token:
   `turso db create dialdesk`, then `turso db show dialdesk --url` and `turso db tokens create dialdesk`.
2. **Email.** Create a [Resend](https://resend.com) API key and verify a sending domain. Invites and password
   resets need it.
3. **Migrate** from your machine, with the production values set in your shell (never committed):
   `TURSO_DATABASE_URL=libsql://... TURSO_AUTH_TOKEN=... npm run db:migrate`
4. **Create the first admin** the same way: `npm run create-admin -- you@company.com "Your Name"`.
5. **Deploy to Vercel**: import the repo and set the [environment variables](#environment-variables)
   (`BETTER_AUTH_URL` is your production URL).
6. **Daily notifications** need no setup: the check runs on its own the first time an admin opens the app after the
   hour chosen in **Settings → Daily notifications**. If you also want it to run when nobody opens the app, set
   `CRON_SECRET`: `vercel.json` then calls `/api/cron/notify` once a day.
7. Optional: **Google sign-in** (create an OAuth client with the redirect URI `https://<your-domain>/api/auth/callback/google`)
   and **receipt photos** (connect a *private* Vercel Blob store; it sets `BLOB_READ_WRITE_TOKEN`).

When an upgrade adds files to `db/migrations`, run `npm run db:migrate` against production **before** deploying
the new code. A migration is recorded only after it succeeds, so a failed run can be run again.

**Not on Vercel?** `npm run build && npm start` runs anywhere with Node. Daily notifications work the same way; to run
them without an admin visit, schedule `npm run notify` (cron, a systemd timer, CI) or call `GET /api/cron/notify` with
`Authorization: Bearer $CRON_SECRET`.

## Environment variables

Names only; see [`.env.example`](.env.example). Never commit `.env`.

| Variable | Required | Purpose |
|---|---|---|
| `TURSO_DATABASE_URL` | yes | `http://127.0.0.1:8080` locally, `libsql://...` for Turso |
| `TURSO_AUTH_TOKEN` | for remote databases | The Turso token; not needed for a `localhost` URL |
| `BETTER_AUTH_SECRET` | yes | 32+ random characters; signs sessions |
| `BETTER_AUTH_URL` | yes | The app's public URL |
| `RESEND_API_KEY`, `EMAIL_FROM` | in production | Invites and password resets. Locally, emails are printed to the server log. |
| `EMAIL_SINK` | no | `resend` sends real email from localhost too |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | no | "Continue with Google". Without them, sign-in is password-only. |
| `CRON_SECRET` | no | 16+ random characters; turns on `/api/cron/notify` for a scheduler |
| `BLOB_READ_WRITE_TOKEN` | no | Receipt photos (a private Vercel Blob store). Without it the receipt field is hidden. |
| `NEXT_PUBLIC_TIME_ZONE` | no | Overrides `timeZone` in the config |
| `TURSO_TEST_DATABASE_URL` (+ `TURSO_TEST_AUTH_TOKEN`) | for `npm test` | A separate, throwaway database. DB tests wipe tables. |

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Local app on :3000 |
| `npm run build` / `npm start` | Production build and server |
| `npm run db:migrate` | Apply `db/migrations` and the auth tables (`-- --test` for the test database) |
| `npm run db:seed` | Demo accounts and data (local database only; `-- --test` or `-- --force` otherwise) |
| `npm run create-admin -- <email> "<name>"` | Create an admin; prints a temporary password once |
| `npm run import -- <file> [--dry-run]` | Import leads from CSV or JSON |
| `npm run notify` | The daily notification check now (overdue and unassigned jobs, DNC conflicts; prunes old rows) |
| `npm test` | Vitest (DB tests skip without `TURSO_TEST_DATABASE_URL`) |
| `npm run typecheck` / `npm run lint` | Types and lint |

## How it is built

- **Next.js 16** (App Router, server actions, Turbopack), **React 19**, **TypeScript**
- **Tailwind CSS 4** and **shadcn/ui** (Radix) components, **FullCalendar** for the schedule, **Recharts** for numbers
- **libSQL / Turso** (SQLite) through `@tursodatabase/serverless`; plain SQL, no ORM
- **Better Auth** (email and password, optional Google, the admin plugin), invite-only
- **Vitest** and Testing Library

```
dialdesk.config.ts     ← the one file to adapt
db/migrations/         ← SQL, applied in order by npm run db:migrate
scripts/               ← migrate, seed, import, notify, create-admin
public/sample-leads.csv
src/
  app/                 ← routes: (app) signed-in pages, (auth) sign-in, api/
  features/<feature>/  ← one folder per feature: queries, actions, rules, components
    calls  callers  follow-ups  import  jobs  leads  money  notifications
    numbers  plans  privacy  profile  queue  settings  workers
  components/          ← the shell (sidebar, nav) and shared UI; components/ui is shadcn
  lib/                 ← db, auth, guards, dates and time zone, phones, formatting, labels
tests/                 ← mirrors src/features; tests/fixtures/test.config.ts is the config tests run with
```

Design choices worth knowing:

- **Leasing, not locking.** *Next lead* claims a lead with one atomic `UPDATE`; the 30-minute lease expires on its own.
- **Optimistic versions.** Every lead, job, plan and worker has a `version`. A stale write is refused with "This changed.
  Reload to see the latest." instead of overwriting someone else's change.
- **One batch per action.** Each user action is one SQL batch (a transaction), including its notifications.
- **Cheap reads.** Queries are written to use indexes (tests check the query plans), so it stays inside free
  database tiers.

## Tests

```bash
# A throwaway database for the DB tests (a second container, on port 8081)
docker run -d --name dialdesk-test-db -p 8081:8080 ghcr.io/tursodatabase/libsql-server:latest
echo "TURSO_TEST_DATABASE_URL=http://127.0.0.1:8081" >> .env
npm run db:migrate -- --test
npm test
```

Without `TURSO_TEST_DATABASE_URL`, the database tests are skipped and the rest still run. Tests use the config in
`tests/fixtures/test.config.ts`, which on purpose has a non-UTC time zone, a trunk prefix and a mobile pattern, so tests
don't change when you edit `dialdesk.config.ts`.

## Security notes

- Sign-up is closed: only admins create accounts. Callers can only open their own leads, and admin pages answer
  "not found" to callers.
- Sessions are revoked on password reset; sign-in and actions are rate-limited.
- Strict security headers and CSP (`src/lib/security-headers.ts`). Imported links are only rendered when they are
  `http(s)`.
- Receipt photos live in a **private** Blob store and are served only to admins.
- Secrets live only in environment variables, and errors are logged without secret values (`src/lib/redact.ts`).

Found a vulnerability? Please open a private security advisory on GitHub rather than a public issue.

## FAQ

**Can admins add, rename or remove lead fields from the app?** Not yet. The built-in fields are fixed because the call
queue, search and duplicate checks depend on them, and the app never changes the database structure itself (that would
risk losing data).

**Can I add more fields to a lead in code?** A lead has a fixed set of columns (reference, name, phones, address, location,
region, size, dates, score, link). To add one: a migration in `db/migrations`, the column in `src/lib/lead.ts`, a field in
`src/features/import/parse.ts`, and wherever you want to show it (`src/features/queue/components/lead-facts.tsx`,
`src/features/leads/components/leads-table.tsx`).

**I don't send anyone out; I only call.** Ignore Schedule, Workers and Money, or remove them from
`src/components/shell/nav-items.ts`. *Booked* still records the booked day as a job you can see on the lead.

**Does it place calls?** No. Calls go through the phone or softphone the caller already uses (`tel:` links), or
WhatsApp. Dialdesk records outcomes, not audio.

**Postgres or MySQL?** Not today. The SQL is the SQLite (libSQL) dialect.

**A different time zone per user?** No. One team, one time zone, so "today" means the same day for everyone.

## License

[MIT](LICENSE)
