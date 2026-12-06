# Contributing

Thanks for helping. Issues and pull requests are welcome.

1. Set up locally with the [quick start](README.md#quick-start-local-5-minutes), plus a test database
   ([Tests](README.md#tests)).
2. Follow the rules in [AGENTS.md](AGENTS.md): business words come from `dialdesk.config.ts`, times from the zone helpers,
   UI from shadcn/ui, schema changes as new migrations.
3. Run `npm run typecheck && npm run lint && npm test` before opening a pull request, and describe what changed and how
   you checked it.

Keep pull requests focused: one feature or fix each. For a bigger change, open an issue first to agree on the approach.

Security problems: please report them privately through a GitHub security advisory, not a public issue.
