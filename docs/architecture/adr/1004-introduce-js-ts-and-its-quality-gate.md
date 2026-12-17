# ADR-1004: Introduce TypeScript/JavaScript and its quality gate

- **Status:** accepted
- **Scope:** system
- **Date:** 2026-12-17
- **Related:** [spec 0001](../../specs/0001-edge-layouter/spec.md) (task T1), [ADR-0006](0006-enforce-modularity-per-language.md), [ADR-0019](0019-one-ci-gate-for-every-language.md), [ADR-0021](0021-default-guardrails-per-language.md), [ADR-1002](1002-edge-layouter-as-plain-data-functions-with-a-registry.md)

## Context
Spec 0001 builds two libraries and one app in TypeScript. No code in a language may be written before the language has a quality gate (ADR-0006). The template has a tested JS/TS set-up (ADR-0021), but it covers only `.ts` files, imports that end in `.js`, and no libraries used from source. Plan 0001 needs more: Preact components (`.tsx`), imports that end in `.ts` so that Node can run the server's source directly, and the export condition `source`, with which this repo uses its libraries without building them first (ADR-1002).

## Decision
We register the language `js-ts` (`.ts .tsx .mts .cts .js .jsx .mjs .cjs`) with one gate for the whole repo. The hooks are in `.pre-commit-config.yaml`; CI runs the same ones.

| Check | Tool, pinned on 2026-12-17 | Set-up |
|-------|----------------------------|--------|
| Runtime and packages | Node 26.15.0 in CI (`engines` `>=26`), npm workspaces `apps/*`, `libs/*` | One lockfile; installs in CI run no install scripts |
| Tools present | `tools/quality/require-tools.sh` | First hook; names `npm ci` when something is missing or older than the lockfile |
| Format | Prettier 3.10.2 | JS/TS files only |
| Complexity | ESLint 10.16.0, eslint-plugin-sonarjs 4.2.3 | Cyclomatic: warn above 10, fail above 15; cognitive: fail above 15; depth 4, parameters 5; function length warns above 80 lines |
| Types | TypeScript 6.0.3, typescript-eslint 8.75.0 `strictTypeChecked` | One `tsconfig.json` for the whole repo |
| Tests | Vitest 5.1.2 | One run over every suite; at least 80 % of lines covered, over all apps and libraries together |
| Boundaries, cycles | dependency-cruiser 18.9.1 | Rules built from the `components.json` files of both levels each time it runs |
| Dead code, unused packages | knip 6.55.0 | |
| Duplication | jscpd 5.4.3 | Shared hook for every language; pre-commit installs it |
| Security | eslint-plugin-security 4.2.1, `npm audit --audit-level=high` | Plugin findings are errors in `apps/` and `libs/` |
| Agent time | `tools/quality/js-ts-agent-hook.sh` | Prettier and ESLint on each file Claude edits |
| Metrics | `tools/quality/js-ts/metrics.mjs`, `tools/quality/arch-metrics/render.mjs` | Collector per level; merge and render step for every language |

Versions are the newest that had been public for about a week, the same waiting time Dependabot uses here.

**Changes from the template's reference files**
- **`.tsx`:** included in tests, coverage, knip and jscpd; JSX is compiled for Preact. The packages that use Preact declare it, so knip ignores the mention in the root `tsconfig.json`.
- **`source` condition:** switched on in TypeScript, Vitest and dependency-cruiser, so checks and boundary rules see a library's source and need no build.
- **`.ts` import endings:** allowed. Only syntax that Node can strip is accepted (no enums, no parameter properties), and type imports must be marked as such.
- **Wider scope:** config files of apps and libraries are type-checked; jscpd also covers `tools/`; a changed test fixture runs the tests.
- **Boundary rules:** taken from OntologyTools. They also catch unregistered apps, imports that don't resolve, and imports from `tools/`.
- **Agent hook:** skips files outside the project and the template's copies in `.claude/`.

**Left out or relaxed**
- `security/detect-object-injection` is off for TypeScript. It flags every `points[i]`, which geometry code is full of, and the compiler already checks keys and possibly missing elements. It stays on for plain JavaScript in apps and libraries.
- Four security rules are off for `tools/`: repo scripts read the files named by the repo's own configuration, and run `git`.
- `tools/` scripts don't count towards coverage. The graph, render and boundary code has tests; the collector was checked by hand.
- No check from the JS/TS column of ADR-0021 is missing.

## Alternatives considered
| Option | Pros | Cons | Why not chosen |
|--------|------|------|----------------|
| TypeScript 7 | Much faster type check | typescript-eslint supports only versions below 6.1 | Dependabot ignores major TypeScript updates until that changes |
| pnpm workspaces | Faster, stricter about undeclared packages | One more tool to install; plan 0001 uses npm commands | npm is enough for three units |
| A `tsconfig.json` per app and library | Node code can't use browser types by mistake | More files, several type-check runs | One command checks everything; a unit can add its own when it needs a stricter one |
| `moduleResolution: Bundler` | Accepts whatever Vite accepts | Hides imports that fail in Node | The library and the server must work in Node |
| Coverage threshold per app and library | A weak unit can't hide behind a strong one | More configuration before any code exists | Can be added later in `vitest.config.ts` |
| Write the metrics collector from scratch | Fits exactly | Repeats work | The collector of OntologyTools (same owner and licence) already emits the schema |

## Consequences
- **Positive:** every JS/TS file is checked the same way while Claude edits it, at commit and in CI. Each check was seen to fail on a deliberate violation.
- **Negative / trade-offs:** nothing can be committed in JS/TS without `npm ci`, and the audit needs network. One shared `tsconfig.json` makes browser types visible in Node code. One coverage threshold covers all units together.
- **Follow-up:** commands and conventions are in `.claude/rules/js-ts.md`. Spec 0001, task T15, adds the end-to-end tests with their own CI job.
