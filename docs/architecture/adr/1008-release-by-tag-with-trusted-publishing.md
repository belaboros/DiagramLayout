# ADR-1008: Release both libraries by pushing a version tag, through GitHub Actions with npm trusted publishing

- **Status:** superseded by [ADR-1010](1010-release-re-run-publishes-only-the-missing-package.md)
- **Scope:** system (repo tooling, CI)
- **Date:** 2026-12-21
- **Related:** [spec 0003](../../specs/0003-reusable-diagram-editor/spec.md) (FR-4, AC-3), idea 0003 Q12, Q19, [ADR-1007](1007-publish-the-libraries-to-npm-in-lockstep.md), [ADR-0008](0008-security-checks-for-a-public-repository.md), [ADR-1005](1005-run-end-to-end-tests-in-one-separate-workflow.md)

## Context
The repo is public. A release must pass the same gate as a pull request, publish both packages or neither, and must not depend on a token that can leak. npm's trusted publishing lets a GitHub workflow publish through OpenID Connect without a stored token, and it adds provenance. It only works for packages that already exist on npm.

## Decision
- `.github/workflows/release.yml` runs on a pushed tag `vX.Y.Z` and on demand with an input `dry-run` (default true).
- Jobs, each needing the one before: **gate** (`pre-commit run --all-files`, then the e2e tests and the release check of ADR-1007), **verify** (tag equals both versions; neither version is on npm yet; build; `npm publish --dry-run --provenance` for both), **publish** (only for a tag and not a dry run: edge-layouter, then diagram-editor, with `--provenance`).
- Only the publish job has `id-token: write`. Actions are pinned to a commit, `persist-credentials: false`, no npm token secret.
- **Bootstrap, once (idea Q19).** For 0.1.0 the user stores a granular npm token that expires within a day as the secret `NPM_BOOTSTRAP_TOKEN`. The publish job uses it only when the secret exists. Afterwards the user deletes the secret and sets up trusted publishing for both packages on npmjs.com. The steps are in `docs/releasing.md`.

## Alternatives considered
| Option | Pros | Cons | Why not chosen |
|--------|------|------|----------------|
| Manual `npm publish` | No workflow | Skips the gate; needs a token on a laptop | Idea Q12 |
| Changesets | Release notes and bumps automated | A bot, PRs and config for two packages in lockstep | Too much for now |
| A long-lived automation token | Works from day one | Can leak; no OIDC | FR-4 |
| Placeholder published from a laptop | No CI secret at all | Breaks the non-goal "no publishing from a developer's computer" | Idea Q19 |

## Consequences
- **Positive:** a release is one deliberate step that always passes the gate and carries provenance.
- **Negative / trade-offs:** if the second publish fails after the first succeeded, the versions differ on npm. The next run then refuses the tag, so the fix is a new patch version (documented). The bootstrap secret path stays in the workflow and is dead code after the first release.
- **Follow-up:** `docs/releasing.md`; the zizmor hook checks the new workflow.
