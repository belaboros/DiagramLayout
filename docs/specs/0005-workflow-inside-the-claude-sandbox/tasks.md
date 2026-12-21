# Tasks 0005 · Development workflow inside the Claude Code sandbox

- **Plan:** [plan.md](plan.md)

Each task is small enough for one focused session, leaves the repo in a working state, and names how it is checked.
Tick a box only once its check passes. `read:` names the sections of `plan.md` the task needs, besides the approach.
Write the result of every trial (T3 to T7) under its task, because T8 documents them. If a trial can't work in the sandbox, don't look for a way around it: note the cause and the user's command (FR-10).

**Scripts**
- [x] T1 · Write the tests, see them fail, then fix `system-map.sh` and `new.sh`; extend `vitest.config.ts` and the `js-ts-tests` hook — covers AC-1, AC-2, AC-3 — read: "Components and files", "The tests" — check: `npx vitest run monorepo-scripts` and `tools/monorepo/system-map.sh --check`
- [x] T2 · Create the branch `feat/0005-sandbox-workflow`, add the row about the sandbox to section 7 of `architecture.md`, and commit everything so far in the sandbox, with all hooks — covers AC-5 — read: "Components and files" — check: the commit output shows the system-map hook as `Passed`
  - Result (2026-12-21): committed in the sandbox as `f9d9077` with all hooks; `system map … Passed`. The case without `TMPDIR` is skipped in the sandbox and runs in CI.

**Trials that need the user** (ask for both in one message)
- [x] T3 · Give the user one command to type after `!`, which compares the scripts of `main` and of the branch outside the sandbox — covers AC-4 (first half) — read: "Verification map" — check: no differences in files, output and exit codes
  - Result (2026-12-21): **no differences.** The user ran the comparison script in their own terminal, outside the sandbox: 14 calls of both scripts on two copies, with equal files, output and exit codes (`0 1 0 0 0 64 1 0 1 0 1 0 0 0` on `main` and on the branch). Only the folder of the copy, and the name and time of the temporary file in the header of `diff -u`, are masked. The script is not in the repo.
- [x] T4 · Give the user the settings block; after the restart, run each browser check as a call of its own, then the one that must stay in the sandbox — covers AC-6 — read: "User settings", "Risks and mitigations" — check: the three commands pass, and `npm run e2e -w libs/diagram-editor` can't start a browser
  - Result (2026-12-21): **works with the settings.** After four tries in which the settings were not active yet, each check passed as a call of its own: `npm run e2e` (`layout-tester` 80 passed, 2 skipped; `diagram-editor` 38 passed), `npm run check:package -w libs/edge-layouter` and `npm run check:release`, in Chromium and WebKit. `npm run e2e -w libs/diagram-editor` is not excluded and stayed in the sandbox: all 38 tests failed because the browsers can't start (Chromium: `icudtl.dat not found in bundle`, then `SIGTRAP`).

**Trials by Claude**
- [x] T5 · `npm ci` in the sandbox — covers AC-9 — read: "Risks and mitigations" — check: `npm test`
  - Result (2026-12-21): works in the sandbox. `npm ci` exits with 0 (276 packages), then `npm test` passes: 1090 passed, 1 skipped (the case without `TMPDIR`). npm warns that the install script of `fsevents` is not covered by `allowScripts`; that is not a fault.
- [x] T6 · Show the live protection of `main` beside `--print-protection`; stop and ask if they differ; then run `tools/bootstrap-github.sh` — covers AC-10 — read: "Findings from planning", "Risks and mitigations" — check: the script ends without an error and the protection is equal, or the fallback is noted
  - Result (2026-12-21): **fallback.** The live protection of `main` and `--print-protection` were equal. The script then stopped with exit code 1 at its first read, before any change: `gh`, started by the script, can't read `~/.config/gh/config.yml` (`operation not permitted`), and the script reports "Repository belaboros/DiagramLayout not found". The protection was compared again afterwards and is still equal. The user's command: `! tools/bootstrap-github.sh`.
- [x] T7 · `copier update --trust --defaults` on a clone under `$TMPDIR`, then delete the clone — covers AC-11 — read: "Risks and mitigations" — check: `git status` of the repo is unchanged
  - Result (2026-12-21): **fallback.** `copier update --trust --defaults` on a clone under `$TMPDIR` ended with a `PermissionError` (exit code 1): copier keeps a mirror of the template in `~/Library/Caches/copier`, which the sandbox blocks. So it did not reach the rendering. The clone is unchanged by it and was deleted; `git status` of the repo is the same before and after. The user's command: `! copier update --trust` (not tried outside the sandbox).

**Documentation and pull request**
- [x] T8 · Write the section in `docs/setup.md` from the results, and the line in `CLAUDE.md` — covers AC-12 — read: "User settings", "The setup guide section" — check: `pre-commit run --all-files`, and every step of FR-3 to FR-9 is in the table
- [x] T9 · Push with `git push -u origin feat/0005-sandbox-workflow`, open the pull request, note its link here and push that too, wait for all checks with `gh pr checks --watch`, then merge — covers AC-4 (CI half), AC-7, AC-8 — read: "Verification map", "The setup guide section" — check: `gh pr view --json state,url` says `MERGED`, and the `e2e` run passed all three checks. Tick this box in the closing change of `/review-spec`
  - Before the push (2026-12-21): `git push --dry-run` signs in to GitHub, so the exception works. The setup guide already says that the push and `gh pr …` work; correct its table if this task shows otherwise.
  - Pull request (2026-12-21): <https://github.com/belaboros/DiagramLayout/pull/10>. The push worked at once. `gh pr create` failed with a multi-line `--body` (it stayed in the sandbox) and worked with `--body-file`; the setup guide says so.
  - CI (2026-12-21): all checks of commit `1e5876c` passed. The `e2e` run (<https://github.com/belaboros/DiagramLayout/actions/runs/50866227118>) passed all three browser checks. Not merged yet: the automatic check of auto mode denied Claude's `gh pr merge` twice, the second time after the user had approved it (idea Q13).
  - Result (2026-12-21): **merged** from Claude's session as `4542364`, after the user had added `"Bash(gh pr merge *)"` to `permissions.allow` in `~/.claude/settings.json` (idea Q14, Q15). The rule worked without a restart of Claude Code. `docs/setup.md` now has the rule, its reason and its risk; this correction and the last notes are not in the pull request and go into the closing change of `/review-spec`.
