# ADR-1011: Run the development workflow in the Claude Code sandbox, with a short list of named exceptions

- **Status:** accepted
- **Scope:** system (repo tooling and the way of working, for every app and library)
- **Date:** 2026-12-21
- **Related:** [spec 0005](../../specs/0005-workflow-inside-the-claude-sandbox/spec.md) (idea Q3, Q6, Q7, Q9); [ADR-0019](0019-one-ci-gate-for-every-language.md), [ADR-1005](1005-run-end-to-end-tests-in-one-separate-workflow.md)

## Context
Claude Code can run its shell commands in a macOS sandbox that limits which files and network hosts they reach. The user works this way, so that Claude can only use the folders they allowed. Three parts of this repo's workflow fail there:

- Shell scripts that call `mktemp` without a path. On macOS this uses a folder under `/var/folders`, whatever `TMPDIR` says, and the sandbox blocks it.
- Checks that start Chromium or WebKit. macOS refuses to start them inside the sandbox, whatever the settings.
- `git push`. Git asks `gh` for the credentials, and `gh` can't read its configuration when a sandboxed command starts it.

Claude Code can run named commands outside the sandbox (`sandbox.excludedCommands`). Such a command has the user's full access, and so has the code it runs.

## Decision
- The sandbox is the normal place to work. Repo scripts must run in it: a script in `tools/` creates temporary files only under `${TMPDIR:-/tmp}`, and a test enforces this.
- Only commands that can't work in the sandbox run outside it: `npm run e2e`, `npm run check:package -w libs/edge-layouter`, `npm run check:release` and `git push *`, besides `gh`, which the user had already excluded. The npm commands are exact matches.
- The exceptions are in the user's global settings, not in the repo. The repo documents them in `docs/setup.md`.
- CI stays the authority: it runs every check on every pull request, whatever ran locally.
- A new exception needs the user's agreement.

## Alternatives considered
| Option | Pros | Cons | Why not chosen |
|--------|------|------|----------------|
| Leave the browser checks to CI | No code that Claude edits runs with full access | A broken user interface is found only after the push | The user wants the checks before the pull request (idea Q3) |
| The user pushes, or only two forms of `git push` are excluded | Smaller exception | A manual step, or pushes that fail in other forms | The user chose every `git push` (idea Q9) |
| Let the sandbox read the GitHub credentials | No exception for `git push` | Every sandboxed command could then use them | Wider than an exception for one command |
| Exceptions in the committed project settings | Same for everyone who clones the repo | Cloning a public repo would loosen the reader's sandbox | The user chose the global settings (idea Q6) |
| Turn the sandbox off for this repo | Everything works | No protection | Defeats the purpose |

## Consequences
- **Positive:** Claude can take a change from edit to merged pull request, and the limits are known beforehand.
- **Negative / trade-offs:** the browser checks run code that Claude may have just edited, and a push runs the repo's push hooks, both with the user's full access. The exceptions also apply in every other project. An excluded command must be a shell call of its own, or it stays in the sandbox.
- **Follow-up:** the sandbox section in `docs/setup.md`, the pointer in the root `CLAUDE.md`, and a row in `architecture.md`, section 7 (spec 0005).
