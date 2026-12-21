# ADR-1010: Release both libraries by pushing a version tag, with trusted publishing, and let a re-run publish only the missing package

- **Status:** accepted
- **Scope:** system (repo tooling, CI)
- **Date:** 2026-12-21
- **Related:** supersedes [ADR-1008](1008-release-by-tag-with-trusted-publishing.md); [spec 0003](../../specs/0003-reusable-diagram-editor/spec.md) (FR-4, AC-3), idea 0003 Q12, Q19, Q25, Q26, [ADR-1007](1007-publish-the-libraries-to-npm-in-lockstep.md), [ADR-0008](0008-security-checks-for-a-public-repository.md), [ADR-1005](1005-run-end-to-end-tests-in-one-separate-workflow.md)

## Context
The repo is public. A release must pass the same gate as a pull request and must not depend on a token that can leak. npm's trusted publishing lets a GitHub workflow publish through OpenID Connect without a stored token, and it adds provenance. It only works for packages that already exist on npm.

ADR-1008 decided the tag release, but it required that neither version be on npm yet. npm cannot publish two packages at once, so if the second publish (diagram-editor) failed after the first (edge-layouter) succeeded, every re-run was refused and the only fix was a new patch version. Idea Q25 narrowed FR-4: "neither is published" holds for every failure before the publish job, and a re-run publishes only the package that is still missing. The review of spec 0003 also found that the publish steps passed an empty `NODE_AUTH_TOKEN` once the bootstrap secret was gone. This ADR restates ADR-1008 with both changes.

## Decision
- `.github/workflows/release.yml` runs on a pushed tag `vX.Y.Z` and on demand with an input `dry-run` (default true).
- Jobs, each needing the one before: **gate** (`pre-commit run --all-files`, then the e2e tests and the release check of ADR-1007), **verify** (tag equals both versions; what is still missing on npm; build and `npm publish --dry-run --provenance` for each missing package), **publish** (only on the tag itself and not a dry run: edge-layouter, then diagram-editor, with `--provenance`, each only if its version is not on npm yet).
- `tools/release/on-npm.mjs` decides what is missing, in both verify and publish (since "Re-run failed jobs" repeats only the publish job): neither version on npm, publish both; only edge-layouter's, publish only diagram-editor (the re-run case); both, or diagram-editor's alone, refuse.
- Only the publish job has `id-token: write`. Actions are pinned to a commit, `persist-credentials: false`, no npm token secret (checked by `tools/release/release-workflow.test.mjs`).
- **Bootstrap, once (idea Q19).** For 0.1.0 the user stores a granular npm token that expires within a day as the secret `NPM_BOOTSTRAP_TOKEN`. The publish steps set `NODE_AUTH_TOKEN` from it only when it is set. Afterwards the user deletes the secret and sets up trusted publishing for both packages on npmjs.com. The steps are in `docs/releasing.md`.

## Alternatives considered
| Option | Pros | Cons | Why not chosen |
|--------|------|------|----------------|
| Keep ADR-1008: refuse any version already on npm | Simplest rule | A failed second publish forces a new patch version and leaves an orphan version | Idea Q25 |
| Edit ADR-1008 in place (not merged yet) | One ADR | Breaks "accepted ADRs are never edited" | Idea Q26 |
| Manual `npm publish` | No workflow | Skips the gate; needs a token on a laptop | Idea Q12 |
| Changesets | Release notes and bumps automated | A bot, PRs and config for two packages in lockstep | Too much for now |
| A long-lived automation token | Works from day one | Can leak; no OIDC | FR-4 |

## Consequences
- **Positive:** a release is one deliberate step that always passes the gate and carries provenance; a failed second publish is fixed by re-running the same tag.
- **Negative / trade-offs:** between a failed second publish and its re-run, npm has edge-layouter's new version without the matching diagram-editor. The workflow asks npm in each run, so a slow or failing npm lookup stops the release (it is refused, never guessed).
- **Follow-up:** `docs/releasing.md` (re-run, token check, what a dry run does not check); the zizmor hook checks the workflow.
