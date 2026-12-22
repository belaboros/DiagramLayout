# Releasing the libraries

Both published packages, `@diagram-layout/edge-layouter` and `@diagram-layout/diagram-editor`, are released together, with the same version, from 0.x ([ADR-1007](architecture/adr/1007-publish-the-libraries-to-npm-in-lockstep.md)). A release is one pushed tag `vX.Y.Z`; the workflow [release.yml](../.github/workflows/release.yml) does the rest ([ADR-1010](architecture/adr/1010-release-re-run-publishes-only-the-missing-package.md), spec 0003 FR-4).

Hosts install the packages as described in the READMEs: [diagram-editor](../libs/diagram-editor/README.md) (sections "Install" and "Embed it") and [edge-layouter](../libs/edge-layouter/README.md).

## What the workflow does

```mermaid
flowchart LR
  T[tag vX.Y.Z pushed, or run on demand] --> G[gate]
  G --> V[verify]
  V -->|tag push, or dry-run off| P[publish]
  V -->|dry run| E[end: nothing published]
```

| Job | Steps | Fails when |
|-----|-------|-----------|
| **gate** | full-history secret scan, `pre-commit run --all-files`, `npm run e2e`, `check:package`, `check:size`, `check:release` | any check fails |
| **verify** | `tools/release/check-versions.mjs`; the tag equals `v` + the version of both packages; `tools/release/on-npm.mjs` asks npm what is still missing; `npm publish --dry-run --provenance` for each missing package (which builds it) | the tag differs, both versions (or diagram-editor's alone) are already on npm, a build fails |
| **publish** | `tools/release/on-npm.mjs` again, then `npm publish --provenance` for edge-layouter, then diagram-editor, each only if its version is not on npm yet | it is not run on the tag itself, or npm refuses |

Each job needs the one before, so a failing gate or a wrong tag publishes nothing. Only the publish job may ask GitHub for an OIDC token (`id-token: write`), and it runs in the GitHub environment `npm`. The workflow stores no npm token; the only secret it can read is the one-time bootstrap token below, and it uses it only while that secret exists.

`tools/release/on-npm.mjs` decides what is published: neither version on npm, both; only edge-layouter's version on npm, only diagram-editor (the re-run after a failed second publish, see below); anything else is refused (spec 0003 FR-4, idea Q25). Both jobs ask npm, because "Re-run failed jobs" repeats only the publish job.

## A normal release

1. On a branch, set the same new version in `libs/edge-layouter/package.json` and `libs/diagram-editor/package.json`, and the same version in diagram-editor's dependency on edge-layouter and in layout-tester's dependencies on both (`apps/layout-tester/package.json`; with the old version there, npm installs the published copy instead of the workspace one). A change that breaks a host bumps the minor version (0.1.x → 0.2.0) and is named in the release notes. Run `npm install` so that `package-lock.json` follows, then `node tools/release/check-versions.mjs` (also a pre-commit hook).
2. Merge the branch to `main`.
3. Optional dry run: in GitHub, Actions → release → Run workflow, on `main`, with `dry-run` ticked and `tag` set to `vX.Y.Z`. It runs gate and verify and publishes nothing.
4. Tag the merge commit on `main` and push the tag:
   ```sh
   git tag vX.Y.Z
   git push origin vX.Y.Z
   ```
5. Watch the run. When it is green, both versions are on npm with provenance. Write the release notes on GitHub (Releases → Draft a new release from the tag), naming every change that breaks a host.

## The first release (0.1.0): bootstrap, once

npm can set up trusted publishing only for a package that already exists, so 0.1.0 is published with a short-lived token (idea 0003 Q19). Nothing is published from a developer's computer.

1. On npmjs.com, create the organisation scope `diagram-layout` if it does not exist yet.
2. Create a **granular access token** with read and write access to the scope `@diagram-layout` (or to all packages), that **expires after 1 day**.
3. In the GitHub repo, Settings → Environments, create (or open) the environment `npm` and add the token as the environment secret `NPM_BOOTSTRAP_TOKEN`.
4. Release 0.1.0 as in "A normal release" (steps 3 to 5).
5. Check the provenance (see "What a dry run does not check"): on npmjs.com each package's 0.1.0 page shows a "Provenance" section linking this repo, `release.yml` and the tag's commit; or run `npm audit signatures` in a project that installs both packages, which must report verified attestations for them.
6. Right after the run: **delete the secret** `NPM_BOOTSTRAP_TOKEN` in GitHub and **revoke the token** on npmjs.com.
7. On npmjs.com, for each of the two packages, Settings → Trusted publishing → GitHub Actions: owner `belaboros`, repository `DiagramLayout`, workflow file `release.yml`, environment `npm`. Then, under Publishing access, choose "Require two-factor authentication and disallow tokens", so that only the workflow can publish.

From then on the publish job uses OIDC alone: the `NPM_BOOTSTRAP_TOKEN` secret no longer exists, so `BOOTSTRAP_TOKEN` is empty and the publish steps leave `NODE_AUTH_TOKEN` as `setup-node` set it (ADR-1010). Check the provenance once more after the first release that uses OIDC alone (0.1.1 or 0.2.0), as in step 5, since that release is the first real use of trusted publishing.

## What a dry run does not check

`npm publish --dry-run --provenance` packs and builds the packages and checks their contents, but it sends nothing to npm: it asks GitHub for no OIDC token, signs no provenance statement and does not test the trusted publisher settings on npmjs.com. A green dry run therefore says nothing about OIDC or provenance. The first real check of provenance is the bootstrap publish of 0.1.0 (step 5 above), and the first real check of trusted publishing is the first release after the bootstrap token is deleted.

## When something goes wrong

- **The gate or verify fails:** nothing was published. Fix the cause on a branch, merge, delete the tag (`git push origin :refs/tags/vX.Y.Z` and `git tag -d vX.Y.Z`) and tag the new commit.
- **The tag differs from the versions:** the verify job says so and publishes nothing. Delete the tag and push the right one.
- **The version is already on npm:** the verify job refuses it. npm versions can't be reused; bump to the next patch version.
- **edge-layouter was published but diagram-editor was not:** re-run the workflow for the same tag ("Re-run failed jobs", or the whole run). `on-npm.mjs` sees edge-layouter's version on npm, skips it and publishes only diagram-editor. If diagram-editor can't be published from that tag at all (its cause needs a code change), bump both packages to the next patch version and release that instead; optionally run `npm deprecate @diagram-layout/edge-layouter@X.Y.Z "Released without diagram-editor; use X.Y.Z+1"` (needs a login with publishing rights; skip it if there is none).
- **diagram-editor's version is on npm but edge-layouter's is not:** the workflow never publishes in that order, so verify refuses it. Find out who published it, then bump both packages.
- **npm refuses the OIDC token** (`E404`/`E403` on publish after the bootstrap): check the trusted publisher settings on npmjs.com (workflow file name `release.yml`, environment `npm`) and that the run was started by the tag.

## How AC-3 is checked

After `release.yml` is on `main`:

1. Run it on demand with `dry-run` ticked and `tag` = `v` + the current version: gate and verify pass, publish is skipped.
2. Run it on demand with `dry-run` ticked and a wrong `tag` (e.g. `v9.9.9`): verify fails at "Tag equals the version of both packages", publish is skipped.
3. `npx vitest run tools/release/release-workflow` passes: no workflow reads any npm token secret (any secret whose name contains npm, node_auth or token, but `GITHUB_TOKEN`) except `NPM_BOOTSTRAP_TOKEN`, which only the publish job reads and uses only when it is set. `pre-commit run zizmor --all-files` passes.
4. After the bootstrap: `gh secret list` and `gh secret list --env npm` show no npm token.

Record the two run links here once they have passed:

| Check | Run | Date |
|-------|-----|------|
| Dry run, matching tag (v0.1.0: verify passed, publish skipped) | [run 50831221263](https://github.com/belaboros/DiagramLayout/actions/runs/50831221263) | 2026-12-21 |
| Dry run, wrong tag (v9.9.9: verify failed on the tag check, publish skipped) | [run 50832384340](https://github.com/belaboros/DiagramLayout/actions/runs/50832384340) | 2026-12-21 |
