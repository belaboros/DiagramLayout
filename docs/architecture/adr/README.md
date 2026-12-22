# Architecture Decision Records

These are the **root** (system-level) ADRs; decisions that concern a single app live in `apps/<app>/docs/architecture/adr/` and are cited as `<app>/ADR-NNNN` (ADR-0011). Read them in order. Each ADR records one decision: its context, the options considered and the consequences. An accepted ADR is never edited. To change a decision, write a new ADR that supersedes it, and update the old one's status line only.

New ADRs are created with `/adr` from [../../templates/adr.md](../../templates/adr.md).

**Numbering (ADR-0020):** `0001`–`0999` come from the project template and are updated only by `copier update`. The project's own ADRs, root and app, are numbered from `1000` up.

## Template ADRs (0001–0999)

| ADR | Decision | Status | Date |
|-----|----------|--------|------|
| [0001](0001-record-architecture-decisions.md) | Record architecture decisions as ADRs | accepted | 2026-11-09 |
| [0002](0002-specification-driven-development.md) | Develop through specifications | accepted | 2026-11-09 |
| [0003](0003-documentation-layout.md) | Keep all project documentation under `docs/` | superseded by [0011](0011-two-level-documentation-and-architecture.md) | 2026-11-09 |
| [0004](0004-diagrams-as-mermaid.md) | Write diagrams as Mermaid in Markdown | accepted | 2026-11-09 |
| [0005](0005-modularity-metrics.md) | Measure modularity with complexity and coupling metrics and store snapshots | accepted | 2026-11-09 |
| [0006](0006-enforce-modularity-per-language.md) | Enforce modularity rules per language, gated at the language's introduction | accepted; CI step superseded by [0019](0019-one-ci-gate-for-every-language.md) | 2026-11-09 |
| [0007](0007-session-history-as-curated-transcripts.md) | Save session history as curated transcripts in `docs/sessions/` | superseded by [0014](0014-save-each-session-once-with-subagent-output.md) | 2026-11-09 |
| [0008](0008-security-checks-for-a-public-repository.md) | Layered security checks for a public repository | accepted | 2026-11-09 |
| [0009](0009-github-repository-protection.md) | Protect `main` and enable GitHub's security features | accepted; branch protection and approvals superseded by [0025](0025-choose-a-branching-strategy-per-project.md) | 2026-11-09 |
| [0010](0010-monorepo-of-loosely-coupled-applications.md) | Develop loosely related applications together in one monorepo | accepted; layout superseded by [0015](0015-libraries-in-libs-folder.md) | 2026-11-13 |
| [0011](0011-two-level-documentation-and-architecture.md) | Document the system at the root and each app in its own folder | accepted | 2026-11-13 |
| [0012](0012-layered-environment-configuration.md) | Layer environment configuration: a base `.env` plus one per app | accepted | 2026-11-13 |
| [0013](0013-shared-data-through-owned-datasets-and-contracts.md) | Share data through owned datasets with versioned contracts | accepted; contract location superseded by [0015](0015-libraries-in-libs-folder.md), data out of git by [0016](0016-commit-or-ignore-each-data-folder.md) | 2026-11-13 |
| [0014](0014-save-each-session-once-with-subagent-output.md) | Save each session once, on demand or at its end, including subagent output | accepted; on-demand command and hook superseded by [0018](0018-ask-before-saving-a-session.md) | 2026-11-20 |
| [0015](0015-libraries-in-libs-folder.md) | Keep libraries and dataset contracts in `libs/` | accepted | 2026-11-20 |
| [0016](0016-commit-or-ignore-each-data-folder.md) | Decide per dataset whether `data/<dataset>/` is committed or git-ignored | accepted | 2026-11-20 |
| [0017](0017-finish-feature-branches-with-one-command.md) | Finish a feature branch with one command, and never delete `main` | accepted; the command superseded by [0025](0025-choose-a-branching-strategy-per-project.md) | 2026-11-20 |
| [0018](0018-ask-before-saving-a-session.md) | Ask before saving a session at its end; save on demand with the bb-session-tools plugin | accepted; always asking superseded by [0026](0026-choose-per-project-whether-sessions-are-saved.md) | 2026-11-29 |
| [0019](0019-one-ci-gate-for-every-language.md) | One CI gate for every language: the pre-commit job, with each language's toolchain set up | accepted | 2026-12-04 |
| [0020](0020-number-adrs-by-owner.md) | Number ADRs by owner: the template uses 0001–0999, the project 1000 and up | accepted | 2026-12-04 |
| [0021](0021-default-guardrails-per-language.md) | Set up a fixed list of deterministic guardrails per language, and validate against it | accepted | 2026-12-04 |
| [0022](0022-e2e-tests-in-their-own-ci-job.md) | Run e2e tests in their own CI job, per affected app, with one required check | proposed | 2026-12-04 |
| [0023](0023-enforce-complexity-and-coupling-metrics.md) | Enforce complexity and coupling metrics with deterministic gates, and never let them get worse | proposed | 2026-12-04 |
| [0024](0024-split-checks-into-pre-commit-pre-push-and-ci.md) | Split the language checks into pre-commit, pre-push and CI layers, when commits get slow | proposed (deferred) | 2026-12-04 |
| [0025](0025-choose-a-branching-strategy-per-project.md) | Choose a branching strategy per project, and let one file decide it | accepted | 2026-12-07 |
| [0026](0026-choose-per-project-whether-sessions-are-saved.md) | Choose per project whether sessions are saved at their end, and start with "don't save" | accepted | 2026-12-07 |
| [0027](0027-keep-always-loaded-instructions-small.md) | Keep the always-loaded instructions small | accepted | 2026-12-08 |

## Project ADRs (1000 and up)

| ADR | Decision | Status | Date |
|-----|----------|--------|------|
| [1000](1000-two-libraries-and-one-app-for-edge-layout.md) | Split edge layout into two libraries and one app, although the editor library has only one user | accepted | 2026-12-17 |
| [1001](1001-neutral-diagram-model-with-resolved-looks.md) | Convert every input into one neutral diagram whose elements carry their own look | accepted | 2026-12-17 |
| [1002](1002-edge-layouter-as-plain-data-functions-with-a-registry.md) | Offer edge layout as functions on plain data, with a registry of algorithms | accepted | 2026-12-17 |
| [1003](1003-expected-layouts-change-only-through-an-approve-command.md) | Store expected layouts as files that only an approve command may change | accepted | 2026-12-17 |
| [1004](1004-introduce-js-ts-and-its-quality-gate.md) | Introduce TypeScript/JavaScript and its quality gate | accepted | 2026-12-17 |
| [1005](1005-run-end-to-end-tests-in-one-separate-workflow.md) | Run end-to-end tests in one separate workflow, for all workspaces | accepted | 2026-12-17 |
| [1006](1006-give-algorithms-the-routes-around-them.md) | Give layout algorithms the routes of the other edges, and let them route edges with placed ends | accepted | 2026-12-20 |
| [1007](1007-publish-the-libraries-to-npm-in-lockstep.md) | Publish `edge-layouter` and `diagram-editor` to public npm, built, in lockstep from 0.x, with Preact as a peer | accepted | 2026-12-21 |
| [1008](1008-release-by-tag-with-trusted-publishing.md) | Release both libraries by pushing a version tag, through GitHub Actions with npm trusted publishing | superseded by [ADR-1010](1010-release-re-run-publishes-only-the-missing-package.md) | 2026-12-21 |
| [1009](1009-editor-host-api-on-a-framework-neutral-controller.md) | Build the editor's chrome and host API on one framework-neutral controller per editor | accepted | 2026-12-21 |
| [1010](1010-release-re-run-publishes-only-the-missing-package.md) | Release both libraries by pushing a version tag, with trusted publishing, and let a re-run publish only the missing package | accepted | 2026-12-21 |
| [1011](1011-run-the-workflow-in-the-sandbox-with-named-exceptions.md) | Run the development workflow in the Claude Code sandbox, with a short list of named exceptions in the user's settings | accepted | 2026-12-21 |
| [1012](1012-write-the-svg-export-from-the-diagram-model.md) | Write the SVG export as text from the diagram model, and report it in a new `svg` field of the `command` event | accepted | 2026-12-21 |
| [1013](1013-lay-out-nodes-through-a-function-the-host-passes.md) | Lay out nodes through a function the host passes, and ship the ELK one behind its own entry point | accepted | 2026-12-22 |
| [1014](1014-route-right-angled-edges-with-an-own-algorithm.md) | Route right-angled edges with an algorithm of our own, and let algorithms say that their routes are right-angled | proposed | 2026-12-22 |
