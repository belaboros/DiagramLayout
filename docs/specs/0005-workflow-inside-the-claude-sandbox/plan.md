# Plan 0005 · Development workflow inside the Claude Code sandbox

- **Status:** approved
- **Spec:** [spec.md](spec.md)
- **Last updated:** 2026-12-21

## Approach
1. **Fix the scripts.** `system-map.sh` and `new.sh` pass `mktemp` a path under `${TMPDIR:-/tmp}`. A test runs both scripts in a throwaway copy and scans `tools/` for other uses.
2. **The user adds the exceptions** to their global settings (Claude can't).
3. **Try each remaining step for real**, and record the result in `tasks.md`.
4. **Document** the results in `docs/setup.md`, then finish with a real push and pull request, which is itself the last trial.

The reasons for the exceptions are in [ADR-1011](../../architecture/adr/1011-run-the-workflow-in-the-sandbox-with-named-exceptions.md).

## Alternatives considered
- **`mktemp -t name`:** on macOS it still prefers the blocked folder.
- **No temporary files (shell variables):** command substitution drops trailing newlines, so the output could change (FR-2).
- **A shared helper script for temporary files:** two callers with one line each don't justify it.
- **A shell test framework (bats):** a new tool. Vitest already runs the tests in `tools/`, locally and in CI.

## Findings from planning
Tried in the sandbox on 2026-12-21:

| Step | Result |
|------|--------|
| `system-map.sh --check` | Fails in `mktemp`. `mktemp "${TMPDIR:-/tmp}/x.XXXX"` works |
| `TMPDIR` missing or not writable | `mktemp` itself prints the path and exits with 1 |
| `TMPDIR` unset | `/tmp` is blocked in the sandbox, so this case is testable only outside it (CI) |
| `gh …` as a command of its own | Works |
| `git push --dry-run` | Fails: `gh`, started by git, can't read its configuration |
| Protection of `main`, live and `--print-protection` | Equal |
| `git ls-remote` of the template | Works. Its `main` is at the commit this repo already uses |

## Components and files
| Path | New/changed | Responsibility |
|------|-------------|----------------|
| `tools/monorepo/system-map.sh` | changed | One temporary folder under `TMPDIR`, removed by a trap that is set right after it is created (today the first file stays if the second `mktemp` fails) |
| `tools/monorepo/new.sh` | changed | Temporary file created **before** the skeleton is copied, so that a bad `TMPDIR` changes nothing in the repo |
| `tools/monorepo/monorepo-scripts.test.mjs` | new | Tests of both scripts, and the scan of `tools/` |
| `vitest.config.ts` | changed | `include` gets `tools/monorepo/**/*.test.mjs` |
| `.pre-commit-config.yaml` | changed | `js-ts-tests` also runs for `^tools/.*\.sh$`, so a script change runs its tests |
| `docs/setup.md` | changed | Section "Working in the Claude Code sandbox" |
| `CLAUDE.md` | changed | One line in "Conventions" that points to it |
| `docs/architecture/architecture.md` | changed | A row in section 7, linking ADR-1011 |

## The tests
Each test builds a throwaway copy under `os.tmpdir()`: `tools/monorepo/`, `.gitignore`, the root `components.json` and `architecture.md`, and what `system-map.sh` looks for in `apps/` and `libs/`, without `node_modules`. It runs the real scripts with `TMPDIR` set to an empty folder.

- `system-map --check`: exit 0, prints `system-map: ok`, and the `TMPDIR` folder is empty afterwards.
- An outdated block: `--check` exits with 1 and leaves nothing behind; without `--check` the block is repaired.
- `TMPDIR` names a missing folder: both scripts fail, name that folder, and the copy is unchanged. This also proves that `TMPDIR` is used.
- `TMPDIR` unset: `--check` passes. Skipped only where `/tmp` isn't writable, so it always runs in CI.
- `new.sh` for an app, a library and a dataset (owner: the new app): each is registered, and `--check` passes.
- Scan: every `mktemp` call in the scripts of `tools/` (not comments, not tests) has a path with `${TMPDIR:-/tmp}`. Node's `os.tmpdir()` respects `TMPDIR` and is allowed.

## User settings
The user merges this into `~/.claude/settings.json`; lists from several settings files are combined. `gh *` is there already.

```json
{
  "sandbox": {
    "excludedCommands": [
      "gh *",
      "git push *",
      "npm run e2e",
      "npm run check:package -w libs/edge-layouter",
      "npm run check:release"
    ]
  },
  "permissions": {
    "allow": [
      "Bash(npm run e2e)",
      "Bash(npm run check:package -w libs/edge-layouter)",
      "Bash(npm run check:release)"
    ]
  }
}
```

- An entry without `*` matches only that exact command, so `npm run e2e -w …` stays in the sandbox ([reference](https://code.claude.com/docs/en/settings-reference#sandbox-excludedcommands)).
- The allow rules avoid a question for each run (idea Q7). The repo's settings already allow `git push`.
- The call stays in the sandbox if it contains `cd`, a pipe to another command or a redirection to a file. `2>&1` is fine.
- The docs don't say whether a running session picks up the change, so restart Claude Code. They also don't say that browsers started by an excluded command are unrestricted; T4 shows it.
- Commands the user types after `!` run outside the sandbox. This is the form of every fallback.

## The setup guide section
- **Settings:** the block above, plus the folders and hosts the workflow needs, written with `~`. Take them from the sandbox description of the session; if something is unclear, ask the user, because Claude can't read that file.
- **Table of steps:** commit, browser checks, push, pull request, `npm ci`, `bootstrap-github.sh`, `copier update`; for each where it runs, its result, and the user's command where needed.
- **Risk** of the exceptions and how to remove them (spec, "Non-functional requirements").
- **Not faults:** `check:release` or a release refusing a published version, the missing `.env`, the protected `.git/config`, and `bootstrap-github.sh` saying "Repository … not found" when `gh` is blocked.
- **`/bb-git-workflow:finish`:** its script `wait-for-checks.sh` fails in the sandbox. Claude runs `gh pr checks --watch` instead, then continues with the merge.
- **Template updates** may bring back the old `mktemp` lines; the tests then fail.

## Architecture impact
- **System level:** no apps, libraries, datasets, edges, contracts or base environment variables. `components.json` stays unchanged.
- **App level:** none.
- **ADRs:** [ADR-1011](../../architecture/adr/1011-run-the-workflow-in-the-sandbox-with-named-exceptions.md)
- **New languages:** none

## Verification map
| Acceptance criterion | How it is verified |
|----------------------|--------------------|
| AC-1 | `npx vitest run monorepo-scripts`; `tools/monorepo/system-map.sh --check` in the sandbox. The case without `TMPDIR` runs in CI |
| AC-2 | `npx vitest run monorepo-scripts` in the sandbox (`new.sh` cases) |
| AC-3 | `npx vitest run monorepo-scripts` (scan) |
| AC-4 | The user runs one comparison command after `!` (T3): the scripts of `main` and of the branch on two copies, `diff -r` and exit codes. The pre-commit job of the pull request passes |
| AC-5 | T2's commit in the sandbox shows `system map … Passed`, not `Skipped` |
| AC-6 | T4: the three commands pass; `npm run e2e -w libs/diagram-editor`, which isn't excluded, still fails to start the browsers |
| AC-7 | `gh run view` of the `e2e` run of the pull request lists the three steps as passed |
| AC-8 | `gh pr view --json state,url` says `MERGED`; link in `tasks.md` |
| AC-9 | T5: `npm ci`, then `npm test`, in the sandbox |
| AC-10 | T6: comparison shown, script run, then protection compared again |
| AC-11 | T7: `copier update` on a clone under `$TMPDIR`; `git status` of the repo is the same before and after |
| AC-12 | T8: checklist against FR-3 to FR-9; `pre-commit run --all-files`; search of the section for personal paths |

## Risks and mitigations
- `npm ci` deletes `node_modules` first; if it then fails, nothing works → the user runs `! npm ci`, and it is documented (FR-10).
- The browsers may not be installed → the user runs `! npx playwright install chromium webkit`.
- `bootstrap-github.sh` changes live settings → it runs only after the comparison. Its first call is a harmless read, so a blocked `gh` stops it before any change.
- `copier update` may do nothing, because the template has no newer commit → record that; the trial still shows that copier can fetch and render in the sandbox.
- `e2e` is not a required check on GitHub → wait for all checks, not only the required ones, before merging.

## Out of scope for this plan
- Fixing `mktemp` in the project template and in the bb-git-workflow plugin; both have their own repos.
