# Setup and maintenance

## After cloning

1. `brew install gitleaks pre-commit jq && pre-commit install`
2. Run the install command of each registered language (Conventions in [CLAUDE.md](../CLAUDE.md)).
3. `cp .env.example .env` and fill it in. Apps layer their own `.env` on top (ADR-0012). Check an app's environment with `tools/env/with-env.sh <app> --check`.
4. Run every check: `pre-commit run --all-files`.

## GitHub protection

Run `tools/bootstrap-github.sh` after the first push, and again after changing the branching strategy. It applies the GitHub security settings (ADR-0009) and the protection of `main` that fits the strategy in [.bb-git-workflow.json](../.bb-git-workflow.json) (ADR-0025).

## Saving sessions

`.bb-session-tools.json` decides whether a session is saved when it ends: `true`, `false` or `ask` (no file means `ask`). Change it with `/bb-session-tools:set-default-for-saving-chat-history`; save on demand with `/bb-session-tools:save-chat-history [name]` (ADR-0026).

## Working in the Claude Code sandbox

Claude Code can run its shell commands in a macOS sandbox, which limits the files and network hosts they reach. This repo's workflow runs there, apart from a few named exceptions ([ADR-1011](architecture/adr/1011-run-the-workflow-in-the-sandbox-with-named-exceptions.md)). The results below are from 2026-12-21.

### Settings

Merge this into `~/.claude/settings.json`, adding to lists that are already there, then restart Claude Code. Claude can't edit this file.

```json
{
  "sandbox": {
    "excludedCommands": [
      "gh *",
      "git push *",
      "npm run e2e",
      "npm run check:package -w libs/edge-layouter",
      "npm run check:release"
    ],
    "filesystem": {
      "allowRead": ["~/.npm", "~/.cache/pre-commit"],
      "allowWrite": ["~/.npm", "~/.cache/pre-commit"]
    }
  },
  "permissions": {
    "allow": [
      "Bash(npm run e2e)",
      "Bash(npm run check:package -w libs/edge-layouter)",
      "Bash(npm run check:release)",
      "Bash(gh pr merge *)"
    ]
  }
}
```

- **Exceptions:** `excludedCommands` run outside the sandbox. An entry without `*` matches only that exact command. Claude must run it as a shell call of its own: with `cd`, a pipe or a redirection to a file it stays in the sandbox and fails.
- **Merging:** `Bash(gh pr merge *)` lets Claude merge a pull request in auto mode. Without it, the automatic check of auto mode denied the merge, even after the user had approved it in the chat.
- **Folders:** the caches of npm and pre-commit. `allowRead` matters only if your settings block reading the home folder.
- **Hosts:** none are allowed in advance. `npm ci` and `npm audit` (a pre-commit hook when `package.json` or the lock file changes) need `registry.npmjs.org`; fetching the template or a new version of a hook needs `github.com`, and installing a hook can need its package registry too. In auto mode Claude names the host with the command; in the default mode Claude Code asks you.
- **Browsers:** if they are missing, type `! npx playwright install chromium webkit`.

### What runs where

Commands typed after `!` at the Claude Code prompt run outside the sandbox, with your full access.

| Step | Where it runs | Result | Your command |
|------|---------------|--------|--------------|
| Commit, with all pre-commit hooks | Sandbox | Works | – |
| Browser checks: the three `npm run` commands above | Outside, through the exceptions | Work. Any other command that starts a browser, such as `npm run e2e -w libs/diagram-editor`, stays in the sandbox and fails | – |
| `git push` | Outside, through the exception | Works. In the sandbox it can't sign in to GitHub | – |
| Open and merge a pull request (`gh pr …`) | Outside, through the exception for `gh` | Works, as a call of its own. Put the text of a pull request in a file (`--body-file`): with a long text in the command, `gh pr create` stayed in the sandbox and failed. In auto mode the merge needs the rule `Bash(gh pr merge *)` | Without the rule: `! gh pr merge <number> --merge` |
| `npm ci`, then `npm test` | Sandbox | Works | – |
| `tools/bootstrap-github.sh` | You | Fails in the sandbox before it changes anything: `gh`, started by the script, can't read its configuration. Compare the live protection of `main` with `tools/bootstrap-github.sh --print-protection` first | `! tools/bootstrap-github.sh` |
| `copier update` | You | Fails in the sandbox: copier keeps a copy of the template in `~/Library/Caches/copier`, which is blocked | `! copier update --trust` |

`/bb-git-workflow:finish` waits for CI with its script `wait-for-checks.sh`, which fails in the sandbox. Claude runs `gh pr checks --watch` instead, then continues with the merge. CI runs every check on every pull request, and its result decides about the merge.

### Risk of the exceptions

- The browser checks run code that Claude may have just edited, with your full access and without asking you.
- `git push *` covers every remote and every push option, and a push runs the push hooks of the repo with your full access.
- `Bash(gh pr merge *)` lets Claude merge pull requests without asking you.
- The exceptions and the allow rules apply in all your projects, to any command with the same name.

To remove an exception, delete its line from `excludedCommands` and from `permissions.allow`, then restart Claude Code. To stop Claude from merging without asking, delete `Bash(gh pr merge *)` from `permissions.allow`. The committed [.claude/settings.json](../.claude/settings.json) also allows `git push` without a question. Without the exceptions, CI still runs the browser checks, and you push with `! git push`.

### Messages that are not faults

- A release refuses a version that is already published, such as 0.1.0.
- `tools/env/with-env.sh <app> --check` lists missing variables if there is no `.env`.
- `.git/config` can't be written: change remotes yourself. Deleting a branch shows a warning but works.
- `tools/bootstrap-github.sh` says "Repository … not found" when `gh` is blocked. The repository is there.
- Chromium stops with `icudtl.dat not found in bundle`: it was started inside the sandbox.

## Template updates

This project was generated from [sdd-template-for-monorepo-with-claude](https://github.com/belaboros/sdd-template-for-monorepo-with-claude). Pull template improvements with `copier update --trust` on a clean branch, and review the diff. Never edit `.copier-answers.yml` by hand. An update may bring back the old `mktemp` lines in `tools/monorepo/system-map.sh` and `new.sh`, which fail in the sandbox; `tools/monorepo/monorepo-scripts.test.mjs` then fails. Keep this repo's version until the template has the same fix.
