# App: layout-tester

This file adds to the root `CLAUDE.md`; everything there applies here too. Purpose: Lets a developer open a real diagram, lay out its edges, adjust it by hand and judge the result.

This app's architecture, components, ADRs (cited as `layout-tester/ADR-NNNN`) and specs are in `apps/layout-tester/docs/`; paths in its `components.json` are relative to the repo root. Run it with its environment through `tools/env/with-env.sh layout-tester -- <command>`; its code never reads `.env` files itself.

## Commands

Run from the repo root. Install, lint, boundaries and the rest of the gate: `.claude/rules/js-ts.md`.

| Need | Command |
|------|---------|
| Unit tests of this app | `npx vitest run apps/layout-tester` |
| Build the page and start | `tools/env/with-env.sh layout-tester -- npm start -w apps/layout-tester` |
| End-to-end tests (they build the page first) | `npm run e2e -w apps/layout-tester -- <name>` |
