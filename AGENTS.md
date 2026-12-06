# Dialdesk: guide for contributors and coding agents

A calling CRM (Next.js 16, libSQL, Better Auth, shadcn/ui). Start with [README.md](README.md).

## Rules of the codebase

- **Business words live in config.** Never hard-code a region list, currency, time zone, phone format or the word for a
  job. Read them from `@config` (`dialdesk.config.ts`) or the helpers in `src/lib/labels.ts`, `src/lib/regions.ts`,
  `src/lib/phones.ts`, `src/lib/format.ts`.
- **Times are wall-clock in the team's zone.** Use `src/lib/dates.ts` and `src/lib/zone.ts` (`localDate`,
  `localInputToIso`, `sqlZoneModifier`), never `new Date().getHours()` or a fixed offset.
- **One feature, one folder** under `src/features/<feature>/`: `queries.ts` (reads), `actions.ts` (server actions),
  rules and schemas, and `components/`. Keep files short.
- **shadcn/ui first.** Use the components in `src/components/ui` before writing custom UI.
- **Writes are one batch, guarded by `version`.** A stale write returns "This changed. Reload to see the latest."
- **Plain SQL with bound parameters.** Never interpolate user or config text into SQL. A schema change is a new file in
  `db/migrations` (never edit one that has shipped).
- **Secrets only in env vars.** Never log, print or commit a value; `src/lib/redact.ts` scrubs errors.
- **Tests run with `tests/fixtures/test.config.ts`**, not the user's config. Add a test with every change
  (`npm test`; DB tests need `TURSO_TEST_DATABASE_URL`, see README).

Before you finish: `npm run typecheck && npm run lint && npm test`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
