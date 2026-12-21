# Tasks 0005 · Development workflow inside the Claude Code sandbox

- **Plan:** [plan.md](plan.md)

Each task is small enough for one focused session, leaves the repo in a working state, and names how it is checked.
Tick a box only once its check passes. `read:` names the sections of `plan.md` the task needs, besides the approach.
Write the result of every trial (T3 to T7) under its task, because T8 documents them. If a trial can't work in the sandbox, don't look for a way around it: note the cause and the user's command (FR-10).

**Scripts**
- [x] T1 · Write the tests, see them fail, then fix `system-map.sh` and `new.sh`; extend `vitest.config.ts` and the `js-ts-tests` hook — covers AC-1, AC-2, AC-3 — read: "Components and files", "The tests" — check: `npx vitest run monorepo-scripts` and `tools/monorepo/system-map.sh --check`
- [ ] T2 · Create the branch `feat/0005-sandbox-workflow`, add the row about the sandbox to section 7 of `architecture.md`, and commit everything so far in the sandbox, with all hooks — covers AC-5 — read: "Components and files" — check: the commit output shows the system-map hook as `Passed`

**Trials that need the user** (ask for both in one message)
- [ ] T3 · Give the user one command to type after `!`, which compares the scripts of `main` and of the branch outside the sandbox — covers AC-4 (first half) — read: "Verification map" — check: no differences in files, output and exit codes
- [ ] T4 · Give the user the settings block; after the restart, run each browser check as a call of its own, then the one that must stay in the sandbox — covers AC-6 — read: "User settings", "Risks and mitigations" — check: the three commands pass, and `npm run e2e -w libs/diagram-editor` can't start a browser

**Trials by Claude**
- [ ] T5 · `npm ci` in the sandbox — covers AC-9 — read: "Risks and mitigations" — check: `npm test`
- [ ] T6 · Show the live protection of `main` beside `--print-protection`; stop and ask if they differ; then run `tools/bootstrap-github.sh` — covers AC-10 — read: "Findings from planning", "Risks and mitigations" — check: the script ends without an error and the protection is equal, or the fallback is noted
- [ ] T7 · `copier update --trust --defaults` on a clone under `$TMPDIR`, then delete the clone — covers AC-11 — read: "Risks and mitigations" — check: `git status` of the repo is unchanged

**Documentation and pull request**
- [ ] T8 · Write the section in `docs/setup.md` from the results, and the line in `CLAUDE.md` — covers AC-12 — read: "User settings", "The setup guide section" — check: `pre-commit run --all-files`, and every step of FR-3 to FR-9 is in the table
- [ ] T9 · Push with `git push -u origin feat/0005-sandbox-workflow`, open the pull request, note its link here and push that too, wait for all checks with `gh pr checks --watch`, then merge — covers AC-4 (CI half), AC-7, AC-8 — read: "Verification map", "The setup guide section" — check: `gh pr view --json state,url` says `MERGED`, and the `e2e` run passed all three checks. Tick this box in the closing change of `/review-spec`
