# ADR-1005: Run end-to-end tests in one separate workflow, for all workspaces

- **Status:** accepted
- **Scope:** system (repo tooling, every app and library with end-to-end tests)
- **Date:** 2026-12-17
- **Related:** an exception to the one gate of [ADR-0019](0019-one-ci-gate-for-every-language.md); a smaller version of the template's proposal [ADR-0022](0022-e2e-tests-in-their-own-ci-job.md); [spec 0001](../../specs/0001-edge-layouter/spec.md) (AC-8, AC-35, idea Q31)

## Context
ADR-0019 runs every check as a pre-commit hook, on each computer and in CI. End-to-end tests don't fit there: they need two installed browsers and a running server, and would make every commit wait. The template proposes a full solution in ADR-0022, with a job per affected app, a nightly run and a required check. That proposal is not accepted, and this repo has only one app and one library with end-to-end tests.

## Decision
- End-to-end tests run in `.github/workflows/e2e.yml`, not in a git hook. The workflow runs on every pull request, on pushes to `main` and on demand.
- One job runs `npm run e2e`, which starts the `e2e` script of every workspace that has one, with Playwright in Chromium and WebKit. The same job checks that the package of `edge-layouter` can be installed and used outside the repo.
- The workflow uses no secrets, has read-only access to the code, and pins its actions to a commit (ADR-0008).
- Tests that need the draw.io desktop app are skipped where it isn't installed, so also in CI.

## Alternatives considered
| Option | Pros | Cons | Why not chosen |
|--------|------|------|----------------|
| A pre-commit hook, as in ADR-0019 | One gate | Slow commits; browsers needed on every computer | Too slow |
| Everything in ADR-0022 | Runs only what a change affects; failures block a merge | Change detection and a job matrix to maintain | Too much for one app |
| Run them only by hand | Nothing to build | Forgotten easily | Failures would be found late |

## Consequences
- **Positive:** every pull request is tested in both browser engines, and commits stay fast.
- **Negative / trade-offs:** a second CI definition beside pre-commit. Every run tests all workspaces. The job is not a required check, so a failure is visible but doesn't block a merge. The draw.io desktop tests run only on a developer's computer.
- **Follow-up:** none. Reconsider ADR-0022 when there are more apps or the job gets slow.
