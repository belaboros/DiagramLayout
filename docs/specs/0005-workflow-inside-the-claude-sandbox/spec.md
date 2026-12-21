# Spec 0005 · Development workflow inside the Claude Code sandbox

- **Status:** implemented
- **Scope:** system (repo tooling and documentation)
- **Idea:** [0005-workflow-inside-the-claude-sandbox](../../ideas/0005-workflow-inside-the-claude-sandbox.md)
- **Last updated:** 2026-12-21

## Problem
The user now runs Claude Code in its macOS sandbox, so that Claude can only access folders the user allowed. Most of this repo's workflow still works there, but some steps don't:

- `tools/monorepo/system-map.sh` creates temporary files in a macOS folder that the sandbox blocks. It is also a pre-commit hook, so Claude can't commit a change in `apps/`, `libs/` or `docs/architecture/`. `tools/monorepo/new.sh`, used by `/scaffold`, creates its temporary file the same way.
- The browser checks can't start Chromium or WebKit, because macOS blocks them inside the sandbox.
- `git push` can't sign in to GitHub, because git gets the credentials from `gh`, which can't read its configuration in the sandbox (found while planning).
- A pull request, a clean install, the GitHub setup script and a template update have not been tried in the sandbox.

Nothing in the repo describes these limits or the settings the workflow needs.

## Goals
- Claude can take a change from edit to merged pull request in the sandbox.
- Claude can run the browser checks on the user's Mac before opening a pull request.
- Every step of the workflow has a known result: it works, or the docs say who runs it instead and how.

## Non-goals
- Making Chromium or WebKit run inside the sandbox.
- Loosening the sandbox beyond the browser checks (idea Q3) and `git push` (idea Q9), or changing the user's settings from this repo: Claude can't edit them, so the user applies them.
- Changing the project template that these scripts come from. It has its own repo.
- Applying a template update. It is only tried out (idea Q4).
- The steps that behave as expected: the release check that refuses the published version 0.1.0, the missing `.env`, and the protected `.git/config`. They are documented, not changed.

## Users and scenarios
1. As the maintainer, I want Claude to commit, push and merge a change in a library from the sandbox, so that I don't have to finish its work by hand.
2. As the maintainer, I want Claude to run the browser tests itself, so that a broken user interface is found before the pull request.
3. As the maintainer setting up another computer, I want the needed settings and known limits in one place, so that I don't have to find them again.
4. As Claude in a new session, I want to know the limits beforehand, so that I don't mistake a sandbox restriction for a defect in the code.

## Functional requirements
| ID   | Requirement | Priority (must/should/could) |
|------|-------------|------------------------------|
| FR-1 | **Temporary files.** Every script in `tools/` that needs temporary files creates them in the folder named by `TMPDIR`, and in the system's usual temporary folder if `TMPDIR` is not set. It removes them when it ends, also after an error. | must |
| FR-2 | **Same behaviour elsewhere.** Outside the sandbox and in CI, `system-map.sh` and `new.sh` give the same output and exit codes as before. | must |
| FR-3 | **Commit from the sandbox.** Claude can commit a change in `apps/`, `libs/` or `docs/architecture/` in the sandbox with all pre-commit hooks active. | must |
| FR-4 | **Browser checks.** With the documented settings, Claude can run `npm run e2e`, `npm run check:package -w libs/edge-layouter` and `npm run check:release` on the user's Mac. They run outside the sandbox. The exception is in the user's global settings and needs no extra approval (idea Q3, Q6, Q7). Of npm's commands it names only these three, not `npm` or `npm run` in general. | must |
| FR-5 | **CI unchanged.** The three browser checks keep running in CI on every pull request, whether or not they ran locally. | must |
| FR-6 | **Push and pull request.** This change itself is pushed, opened as a pull request and merged after CI passes, by Claude from its sandboxed session (idea Q4). With the documented settings, `git push` runs outside the sandbox (`git push *`, idea Q9). In auto mode, the merge also needs the permission rule `Bash(gh pr merge *)` in the user's settings (idea Q14). | must |
| FR-7 | **Clean install.** `npm ci` is tried in the sandbox, and afterwards the unit tests pass (idea Q4). | must |
| FR-8 | **GitHub setup script.** `tools/bootstrap-github.sh` is tried from Claude's session (idea Q4). First, the live protection of `main` is compared with what the script would set. If they differ, the user decides before it runs. | must |
| FR-9 | **Template update.** `copier update` is tried on a throwaway copy of the repo. Its result is not merged (idea Q4). | must |
| FR-10 | **Documented fallback.** If a step of FR-7 to FR-9 can't work in the sandbox, the docs name the cause and the exact command the user runs instead. No further sandbox exception is added without asking the user. | must |
| FR-11 | **Setup guide.** `docs/setup.md` has a section about the sandbox: the settings to add, which steps work, which run outside the sandbox and what that risks, which the user runs, and the expected messages that are not faults (idea Q5). It contains no personal paths or secrets. | must |
| FR-12 | **Pointer for Claude.** The root `CLAUDE.md` has one line that points to that section (idea Q5). | must |

## Apps and shared data affected
- **Repo tooling:** `tools/monorepo/system-map.sh` and `tools/monorepo/new.sh`.
- **Documentation:** `docs/setup.md` and the root `CLAUDE.md`.
- **Outside the repo:** the user's `~/.claude/settings.json`, changed by the user.
- **Apps, libraries, datasets, base environment variables:** none.

## Non-functional requirements
- **Security:** the browser checks run code that Claude may have just edited, with the user's full access, without a separate approval, and the exception also covers commands with these names in every other project. The user accepted this risk (idea Q3, Q6, Q7); the setup guide states it and says how to remove the exception.
- **Security of pushing:** `git push *` also covers other remotes and every push option, in every project, and a push runs that repo's push hooks with the user's full access. The user accepted this (idea Q9); the setup guide states it too.
- **Security of merging:** the permission rule `Bash(gh pr merge *)` lets Claude merge pull requests in every project without asking. The user accepted this (idea Q14, Q16); the setup guide states it and says how to remove the rule.
- **Portability:** the scripts work on macOS and on the Linux runners of CI.

## Acceptance criteria
- [ ] AC-1 (FR-1): Given the sandbox, when `tools/monorepo/system-map.sh --check` runs, then it exits with 0 and leaves no temporary file behind. With `TMPDIR` set to another writable folder, its temporary files are created there; with `TMPDIR` unset outside the sandbox, it still works.
- [ ] AC-2 (FR-1): Given a throwaway copy of the repo in the sandbox, when `tools/monorepo/new.sh` creates a new app, library and dataset, then each one is registered and the system map check passes.
- [ ] AC-3 (FR-1): A search of the scripts in `tools/` finds no temporary file created without regard to `TMPDIR`.
- [ ] AC-4 (FR-2): Given the same repo state, when both scripts run before and after the change outside the sandbox, then their results and exit codes are equal, and the pre-commit job in CI passes.
- [ ] AC-5 (FR-3): Given a change in `docs/architecture/` or `libs/`, when Claude commits it in the sandbox, then the `system-map` hook runs (it is not skipped) and the commit succeeds without `--no-verify`.
- [ ] AC-6 (FR-4): Given the documented settings, when Claude runs each of the three browser checks, then Chromium and WebKit start and the check passes. Another `npm run` command still runs inside the sandbox.
- [ ] AC-7 (FR-5): The pull request's `e2e` workflow runs all three browser checks.
- [ ] AC-8 (FR-6): The pull request of this change was pushed (with the documented settings) and merged from Claude's session; its link is in the tasks file.
- [ ] AC-9 (FR-7): `npm ci` was run in the sandbox and `npm test` passes afterwards, or the fallback of FR-10 is documented.
- [ ] AC-10 (FR-8): The comparison of the protection of `main` was shown before the script ran. The script then finished without an error and the protection equals `--print-protection`, or the fallback of FR-10 is documented.
- [ ] AC-11 (FR-9): `copier update` finished on a throwaway copy, or the fallback of FR-10 is documented. The repo itself is unchanged by it.
- [ ] AC-12 (FR-10, FR-11, FR-12): `docs/setup.md` lists every step of FR-3 to FR-9 with its result and, where needed, the user's command. `CLAUDE.md` links to the section. The secret scan passes.

## Edge cases and failure modes
- **`TMPDIR` names a missing or read-only folder:** the script stops with an error that names the folder and changes nothing in the repo.
- **`gh` inside a script:** the user's sandbox exception covers `gh` only as a command of its own. `bootstrap-github.sh` calls it from inside the script, so it will probably fail in the sandbox; FR-10 then applies.
- **`/bb-git-workflow:finish`** waits for CI with a script that calls `gh` and `mktemp` itself, so that step fails in the sandbox. The plugin has its own repo; the setup guide names the `gh` command that Claude runs instead.
- **A browser check or a push combined with other commands** in one shell call may stay in the sandbox and fail. The setup guide says to run it on its own.
- **A browser check fails locally but passes in CI, or the other way round:** the CI result decides about the merge.
- **A later template update** may bring back the old lines of the two scripts. The setup guide mentions it until the template has the same fix.

## Open questions
- None.
