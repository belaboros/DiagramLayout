---
paths:
  - "**/*.ts"
  - "**/*.tsx"
  - "**/*.mts"
  - "**/*.cts"
  - "**/*.js"
  - "**/*.jsx"
  - "**/*.mjs"
  - "**/*.cjs"
  - "**/package.json"
  - "**/tsconfig*.json"
---

# JS/TS (ADR-1004)

npm workspaces (`apps/*`, `libs/*`) with one root `package-lock.json`. Run everything from the repo root.

| Need | Command |
|------|---------|
| Install | `npm ci` |
| Full gate, as in CI | `pre-commit run --all-files` (checks only files git knows: `git add` new ones first) |
| Format | `npm run format` |
| Lint, complexity, security | `npm run lint` |
| Type check | `npm run typecheck` |
| All tests with coverage (at least 80 % of lines) | `npm test` |
| Some tests | `npx vitest run <part of the file name>` |
| End-to-end tests of one workspace | `npm run e2e -w <workspace> -- <name>`; all: `npm run e2e`; once before: `npx playwright install chromium webkit` |
| Boundaries and cycles | `npm run boundaries` |
| Dead code, unused packages | `npm run deadcode` |
| Metrics of one level | `node tools/quality/js-ts/metrics.mjs <components.json>` |
| Merge and render metrics | `node tools/quality/arch-metrics/render.mjs <metrics-dir> <architecture.md> <title> <snapshot.json>...` |
| Release check: both packages packed and used in a blank Preact host (spec 0003) | `npm run check:release` |
| Size of the editor package (< 150 kB minified) | `npm run check:size -w libs/diagram-editor` |
| Versions of the two packages in lockstep | `node tools/release/check-versions.mjs` |
| Which package versions a release still publishes (asks npm) | `node tools/release/on-npm.mjs` |
| Release | push a tag `vX.Y.Z`; steps in `docs/releasing.md` (ADR-1010) |

## Conventions
- **Layout:** code in `src/`, entry point `src/index.ts` (library) or `src/main.ts` (app). Unit tests are `*.test.ts` or `*.test.tsx` next to the code or in `tests/`. End-to-end tests are `e2e/*.spec.ts` (Playwright, with their own workflow `e2e.yml`); Vitest doesn't run them.
- **Imports** between files end in `.ts` or `.tsx`. Type imports use `type`. Node runs the source directly, so no enums, namespaces or parameter properties.
- **Libraries** are imported by package name (`@diagram-layout/<lib>`), never by path. Their `package.json` exports `./src/index.ts` under `source` and `dist/` by default (ADR-1002). Plain `node` needs `--conditions=source` to use them unbuilt.
- **A new workspace** needs a `package.json` with `"private": true` (the published libraries `edge-layouter` and `diagram-editor` are the exception, ADR-1007) and `"type": "module"`, then `npm install` at the root. Declare every package a unit imports in its own `package.json`, with an exact version.
- **Component tests** start with `// @vitest-environment jsdom`.
- **Boundaries** come from the `components.json` files; never edit rules in `.dependency-cruiser.cjs`.
- **Findings** are fixed by refactoring. Turning a rule off needs a reason in `eslint.config.mjs`, and an ADR if it is a threshold or boundary.
- **TypeScript stays below 6.1** until typescript-eslint supports newer versions.
