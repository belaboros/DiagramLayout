# 0005 · Development workflow inside the Claude Code sandbox

- **Status:** done
- **Scope:** system
- **Captured:** 2026-12-21
- **Spec:** [0005-workflow-inside-the-claude-sandbox](../specs/0005-workflow-inside-the-claude-sandbox/spec.md) (approved), [plan](../specs/0005-workflow-inside-the-claude-sandbox/plan.md)

## Original idea

> create a spec for the TODO steps you collected:
>
> Doesn't work
> Commits that touch apps/, libs/ or docs/architecture/: the system-map hook fails because mktemp uses a macOS temp folder that the sandbox blocks. The same line is in tools/monorepo/new.sh, so /scaffold should fail too. With a writable temp folder, the system-map check passes.
> Browser tests: e2e, check:package and check:release can't start Chromium or WebKit. Access to the browsers' folder isn't enough, because macOS blocks them inside the sandbox. I suggest leaving these to CI, since running them outside the sandbox would give code I can edit your full access.
> Expected, not faults
> Release check: it refuses 0.1.0 because that version is already published.
> .env: you don't have one, so with-env.sh --check lists missing variables. The app runs without it.
> Git settings: I can't change .git/config, so you'd need to change remotes yourself. Deleting a branch shows a warning but works.
> Not tested
> Changes on GitHub: a real push, or creating and merging a pull request.
> Setup and maintenance: npm ci, tools/bootstrap-github.sh and copier update.
> I removed my test branch and temporary files, and the repo is unchanged.
>
> [Claude] Should I fix mktemp in tools/monorepo/system-map.sh and tools/monorepo/new.sh on a new branch, and open a pull request that merges into main automatically once CI passes? That would also test the remaining GitHub steps.

## Q&A log

<!--
Append one entry per question, oldest first. Never delete entries.

### YYYY-MM-DD · <stage: idea | spec | plan | implement | review | architecture | scaffold> · Q<n>
**Asked by:** Claude | user
**Q:** [<skill · stage>] <question exactly as asked>
**Options offered:** <list, or "free text">
**A:** <the answer, verbatim if it is the user's; a summary if it is Claude's>
**Effect:** <what changed because of it, e.g. "added FR-4 to spec">
-->

### 2026-12-21 · idea · Q1
**Asked by:** Claude
**Q:** [Claude] Should I fix `mktemp` in `tools/monorepo/system-map.sh` and `tools/monorepo/new.sh` on a new branch, and open a pull request that merges into main automatically once CI passes? That would also test the remaining GitHub steps.
**Options offered:** free text
**A:** "create a spec for the TODO steps you collected:" (followed by Claude's list, quoted above)
**Effect:** No fix yet; the findings are captured as this idea and get a spec first.

### 2026-12-21 · spec · Q2
**Asked by:** Claude
**Q:** [spec · scope] The sandbox findings concern repo tooling (tools/monorepo scripts), docs and the development workflow, not one app. I propose scope 'system', with no datasets and no app or library code changed. Is that right?
**Options offered:** System: repo tooling (Recommended) · Something else
**A:** System: repo tooling (Recommended)
**Effect:** Scope set to `system`; the spec lives in `docs/specs/0005-workflow-inside-the-claude-sandbox/`. No app, library or dataset changes.

### 2026-12-21 · spec · Q3
**Asked by:** Claude
**Q:** [spec · clarifying question] The browser tests (e2e, check:package, check:release) can't start Chromium or WebKit inside the sandbox. How should they be handled when Claude works on this repo?
**Options offered:** Leave to CI (Recommended) · You run them locally · Run outside the sandbox (fast, but code Claude can edit would then run with your full access)
**A:** Run outside the sandbox
**Effect:** The three browser checks are to run locally outside the sandbox; CI keeps running them too. The accepted risk is stated in the spec.

### 2026-12-21 · spec · Q4
**Asked by:** Claude
**Q:** [spec · clarifying question] Some steps were never tested in the sandbox: a real push, creating and merging a pull request, npm ci, tools/bootstrap-github.sh and copier update. Which should this spec require to be verified?
**Options offered (several allowed):** Push and pull request · npm ci · bootstrap-github.sh · copier update (on a throwaway branch or copy only; the result is not merged)
**A:** Push and pull request, npm ci, bootstrap-github.sh, copier update
**Effect:** All four get a requirement and an acceptance criterion.

### 2026-12-21 · spec · Q5
**Asked by:** Claude
**Q:** [spec · clarifying question] Where should the repo describe what works in the sandbox, what doesn't, and the settings it needs?
**Options offered:** Section in docs/setup.md (Recommended) (plus a one-line pointer in CLAUDE.md) · Only docs/setup.md · No documentation
**A:** Section in docs/setup.md (Recommended)
**Effect:** A sandbox section in `docs/setup.md` and a one-line pointer in the root `CLAUDE.md`.

### 2026-12-21 · spec · Q6
**Asked by:** Claude
**Q:** [spec · clarifying question] You chose to run the browser tests (e2e, check:package, check:release) outside the sandbox. Where should that exception be set? Claude can't edit these files, so you would paste it in either way.
**Options offered:** This project, your copy only (Recommended) · Your global settings (the same command names would run outside the sandbox in every project) · Committed project settings
**A:** Your global settings
**Effect:** The exception goes into the user's `~/.claude/settings.json` and holds in every project; the repo only documents it.

### 2026-12-21 · spec · Q7
**Asked by:** Claude
**Q:** [spec · clarifying question] Outside the sandbox, these tests run code that Claude may have just edited, with your full access. Should Claude need your approval each time it runs one?
**Options offered:** Ask every time (Recommended) · No extra approval (auto mode's automated check still reviews each command)
**A:** No extra approval
**Effect:** No `ask` rule is added for these commands. The spec names the accepted risk.

### 2026-12-21 · spec · Q8
**Asked by:** Claude
**Q:** [spec · approval] Do you approve spec 0005, 'Development workflow inside the Claude Code sandbox' (docs/specs/0005-workflow-inside-the-claude-sandbox/spec.md)? Scope: system (repo tooling and docs). Must-haves: (1) tools scripts create temporary files in a folder the sandbox allows, so commits in apps/, libs/ and docs/architecture/ work; (2) e2e, check:package and check:release run outside the sandbox through your global settings, only these three commands, without extra approval, and CI keeps running them; (3) a real push and merged pull request, npm ci, bootstrap-github.sh and copier update are tried; if one can't work, the docs give the command you run instead; (4) a sandbox section in docs/setup.md and one line in CLAUDE.md. Accepted risk: these three commands run code Claude may have just edited, with your full access, in every project. Open questions: none.
**Options offered:** Approve · Change something
**A:** Approve
**Effect:** Spec 0005 set to `approved`; idea set to `specified`; both indexes updated.

### 2026-12-21 · plan · Q9
**Asked by:** Claude
**Q:** [plan · spec conflict] Spec 0005 says Claude pushes from the sandbox (FR-6), but a dry run shows `git push` can't sign in there: git asks `gh` for the credentials, and `gh` is blocked when another command starts it. `gh` commands on their own work. How should pushing work? The first two options add an exception to your global settings, so the spec would change.
**Options offered:** Exclude two push forms (Recommended) (only `git push -u origin *` and `git push origin --delete *`) · Exclude every git push (`git push *`, also other remotes and any push option, in every project) · You push yourself
**A:** Exclude every git push
**Effect:** `git push *` becomes a second documented exception in the user's global settings. Changed in the spec: non-goals, FR-4, FR-6, affected parts, security, AC-6, AC-8 and an edge case.

### 2026-12-21 · plan · Q10
**Asked by:** Claude
**Q:** [plan · approval] Do you approve the plan for spec 0005 (docs/specs/0005-workflow-inside-the-claude-sandbox/plan.md), with ADR-1011 and the spec changes for pushing? (1) system-map.sh and new.sh create temporary files under TMPDIR; new tests check this and run in CI. (2) You add `git push *` and the three browser checks to your global settings, then restart Claude Code. You also run one comparison command. (3) Claude tries npm ci, bootstrap-github.sh (live protection of main already matches the script) and copier update on a throwaway copy. bootstrap-github.sh will probably fail in the sandbox, and then you run it. (4) Claude writes the sandbox section in docs/setup.md, then pushes, opens the pull request and merges it once all checks pass. Accepted risk: the browser checks and every `git push` run with your full access, in every project.
**Options offered:** Approve · Change something
**A:** Approve
**Effect:** Plan 0005 set to `approved`, ADR-1011 to `accepted`, idea to `planned`; the indexes updated.

### 2026-12-21 · implement · Q11
**Asked by:** Claude
**Q:** [implement · T3 and T4, user steps] Spec 0005 (development workflow inside the Claude Code sandbox) can't continue without two steps from you. All remaining tasks depend on them: the setup guide (T8) documents their results, and the pull request (T9) needs `git push *` from the settings in step 2. 1) Compare the scripts (T3): type `! bash /private/tmp/claude-501/s/220279171359/scratchpad/compare-0005.sh`; expected last line: `T3: no differences`. 2) Add the settings (T4): merge the block from the plan, section "User settings", into `~/.claude/settings.json`. `npm run e2e` was tried again and the browsers still crashed at launch, so the exceptions are not active in this session. These commands and every `git push` then run with your full access, in every project. Do step 1 first, then restart Claude Code and run `/implement-loop 0005` again. Tell Claude the result of step 1. (Shortened: the settings block was quoted in full.)
**Options offered:** Do both steps now (Recommended) · Only the comparison now (T4, T8 and T9 stay open) · Settings are already added and Claude Code was restarted (Claude looks into why the exception has no effect) · Pause
**A:** Do both steps now (Recommended)
**Effect:** The user does both steps, then restarts Claude Code. No outcome was reported yet, so T3 and T4 stay open; `tasks.md` says what is awaited.
**Outcome (2026-12-21), step 1:** the user ran the comparison in their own terminal and pasted its output: 14 calls, the same exit codes on `main` and on the branch (`0 1 0 0 0 64 1 0 1 0 1 0 0 0`), "T3: no differences". T3 is done. Nothing was reported about step 2 (settings and restart), so T4 stays open.

### 2026-12-21 · implement · Q12
**Asked by:** Claude
**Q:** [implement · T4, user settings] Are the new sandbox settings in your `~/.claude/settings.json`, and did you fully restart Claude Code afterwards? `npm run e2e` was run again at about 19:02, and Chromium still crashed at launch as it does inside the sandbox, so the exception for this command is not active in this session. `gh`, which was already on the exception list, still works. T4, the setup guide (T8) and the pull request (T9, which needs `git push *`) depend on these settings. What to do: merge the block into `~/.claude/settings.json`, adding to existing lists, then quit and restart Claude Code and run `/implement-loop 0005`. These three checks and every `git push` then run with your full access, in every project. (Shortened: the settings block of the plan was quoted in full.)
**Options offered:** Not yet, I'll add them and restart now (Recommended) · They are in the file, but I haven't restarted · They are in the file and I restarted (Claude looks into why the exception has no effect) · Pause
**A:** "Create the command to modify my Claude settings."
**Effect:** Claude gives the user a `jq` command that merges the settings block into the file; the user runs it in their own terminal and then restarts Claude Code. T4 stays open until then.
**Outcome (2026-12-21):** in the next session the exceptions were active: the three browser checks pass, and `git push --dry-run` signs in. T4 is done.

### 2026-12-21 · implement · Q13
**Asked by:** Claude
**Q:** [implement · T9, merge] Pull request #10 for spec 0005 (development workflow inside the Claude Code sandbox) is ready, but Claude's merge was blocked: https://github.com/belaboros/DiagramLayout/pull/10. All CI checks passed on its latest commit, `1e5876c`: pre-commit hooks, secret scan, and the three browser checks. GitHub reports no conflicts. The approved plan says that Claude merges it, but Claude Code's automatic check in auto mode denied the command as "Destructive or Unwanted Actions". The denied command was `gh pr merge 10 --merge --match-head-commit 1e5876c7625aa71337ed31d46655d00d8ca541f8`. It adds the branch to `main` with a merge commit, only if the branch hasn't changed since the checks, and doesn't delete the branch. This is the last task before `/review-spec`. AC-8 of the spec requires the merge to come from Claude's session. How should the pull request be merged?
**Options offered:** Allow Claude to merge (Recommended) (Claude tries the same command once more; the automatic check may still deny it) · You merge it yourself (AC-8 and the setup guide then change) · Review first, then merge
**A:** Allow Claude to merge (Recommended)
**Effect:** Claude runs the same command once more. The spec stays unchanged.
**Outcome (2026-12-21):** the automatic check denied the same command again, for the same reason. Pull request #10 is still open; the user decides how to go on.

### 2026-12-21 · implement · Q14
**Asked by:** Claude
**Q:** [implement · T9, merge denied again] Pull request #10 for spec 0005 (development workflow inside the Claude Code sandbox) is still open: https://github.com/belaboros/DiagramLayout/pull/10. After you approved the merge, Claude ran the same command once more. Claude Code's automatic check in auto mode denied it again, with the same reason: "Destructive or Unwanted Actions". The command was `gh pr merge 10 --merge --match-head-commit 1e5876c7625aa71337ed31d46655d00d8ca541f8`. It adds the branch to `main` with a merge commit and doesn't delete the branch. The pull request is ready: all CI checks passed on its latest commit, `1e5876c`, and there are no conflicts. Claude won't try another way around the check, so either you merge or you add a permission rule. How should it go on?
**Options offered:** You merge it yourself (Recommended) (AC-8 changes, and the setup guide lists merging as the user's step in auto mode) · Add a permission rule, then Claude merges (`"Bash(gh pr merge *)"` in `permissions.allow` of `~/.claude/settings.json`; untested; in the global settings it lets Claude merge pull requests in all projects without asking; AC-8 stays) · Pause
**A:** Add a permission rule, then Claude merges
**Effect:** The user adds the rule by hand and may have to restart Claude Code. Then Claude runs the merge command once. The setup guide gets the rule and its risk in the closing change. T9 stays open until then.

### 2026-12-21 · implement · Q15
**Asked by:** Claude
**Q:** [implement · T9, permission rule] Is the rule `"Bash(gh pr merge *)"` now in `permissions.allow` of your `~/.claude/settings.json`, and did you restart Claude Code after adding it? It is needed to merge pull request #10 for spec 0005 (development workflow inside the Claude Code sandbox): https://github.com/belaboros/DiagramLayout/pull/10. Claude Code's automatic check in auto mode denied Claude's merge twice, and you then chose to add this rule so that Claude can merge. Nothing in the repo or in this session's instructions says that the rule is there, and Claude can't read that file in the sandbox, so Claude has not tried the merge again. The pull request is still ready: it is open, all three CI jobs passed on its latest commit `1e5876c`, and GitHub reports it as clean to merge. Once you confirm, Claude runs this command once: `gh pr merge 10 --merge --match-head-commit 1e5876c7625aa71337ed31d46655d00d8ca541f8`. It adds the branch to `main` with a merge commit and doesn't delete the branch. The rule has a risk: in the global settings, it lets Claude merge pull requests in all your projects without asking. It is also untested whether the rule stops the denial.
**Options offered:** The rule is there and I restarted (Recommended) · Rule there, not restarted (Claude runs the command once in this session; the rule may not be active yet; if the command is denied, restart Claude Code and run `/implement-loop 0005` again) · I'll merge it myself (AC-8 and the setup guide then change) · Not yet, pause
**A:** "Rule there, not restarted"
**Effect:** Claude runs the merge command once in this session.
**Outcome (2026-12-21):** the merge worked at once, without a restart: pull request #10 is merged into `main` as `4542364`. The setup guide has the rule and its risk. T9 is done.

### 2026-12-21 · review · Q16
**Asked by:** Claude
**Q:** [review-spec · spec wording] All 12 acceptance criteria of spec 0005 (development workflow inside the Claude Code sandbox) pass. The reviewer found one gap: the permission rule "Bash(gh pr merge *)", which you added so that Claude could merge pull request #10, is described with its risk in docs/setup.md, but not in the spec. The risk is that Claude can merge pull requests in all your projects without asking. The spec is meant to be the source of truth. Should Claude add the rule and its accepted risk to the spec (requirement FR-6 and the security section)?
**Options offered:** Add it to the spec (Recommended) · Add it, and fix the guide (also say in `docs/setup.md` that the `copier update` fallback was not tried outside the sandbox, and that GitHub does not require the `e2e` check before a merge) · Leave the spec as it is
**A:** Add it to the spec (Recommended)
**Effect:** FR-6 and the security section of the spec name the rule and its accepted risk. The setup guide stays as it is.
