# ADR-1007: Publish `edge-layouter` and `diagram-editor` to public npm, built, in lockstep from 0.x, with Preact as a peer

- **Status:** accepted
- **Scope:** system (both libraries, their manifests, every host inside and outside the repo)
- **Date:** 2026-12-21
- **Related:** [spec 0003](../../specs/0003-reusable-diagram-editor/spec.md) (FR-1 to FR-3, FR-5, AC-1, AC-2, AC-22), idea 0003 Q3, Q13, Q17, [ADR-1002](1002-edge-layouter-as-plain-data-functions-with-a-registry.md)

## Context
Applications in other git repos, starting with OntologyTools, want to embed the diagram editor. Today both libraries are `private` workspaces, and only `edge-layouter` has a build. The editor uses Preact; a host that is itself a Preact app must not end up with two copies, because hooks break across copies. Hosts need one simple rule for which versions fit together.

## Decision
- Both packages are published to the public npm registry as `@diagram-layout/edge-layouter` and `@diagram-layout/diagram-editor`, licence Apache-2.0, with `publishConfig.access: public`. They are no longer `private`. `layout-tester` stays private.
- Each ships only `dist/`: JavaScript emitted by `tsc` per source file, plus `.d.ts`. The `source` export condition of ADR-1002 stays for use inside the repo. The editor's styles are a TypeScript string module, so the build needs no CSS step and hosts need no CSS loader.
- `preact` is a `peerDependency` of `diagram-editor` (`>=11.2.0 <12`) and an exact devDependency for the workspace. `edge-layouter` stays a normal dependency, pinned to the exact same version.
- Both packages always carry the same version, starting at 0.1.0. A change that breaks hosts bumps the minor. A check fails the gate when the versions differ or the pin doesn't match.
- The minified size of `diagram-editor`, without its dependencies, is capped at 150 kB by a check.
- A release check packs both packages, installs them into a blank Preact host outside the workspace, type-checks it and renders it in Chromium and WebKit.

## Alternatives considered
| Option | Pros | Cons | Why not chosen |
|--------|------|------|----------------|
| Bundle edge-layouter into the editor | One package | Hosts that use both get two registries of algorithms | Breaks `listAlgorithms` for hosts |
| Preact as a normal dependency | Simpler install | Two copies in a Preact host | Hooks fail across copies |
| Independent versions | Precise semver per package | Hosts must find matching pairs | Lockstep was chosen (idea Q13) |
| A bundler build (Vite library mode) | One minified file | Another build path; source maps per file lost | `tsc` already builds edge-layouter; Vite is used only to measure size |

## Consequences
- **Positive:** a plain `npm install` works in any repo; one version number to talk about.
- **Negative / trade-offs:** every release bumps both packages, even if only one changed. A host on Preact 10 can't use the editor.
- **Follow-up:** remove `private` from both library manifests; amend the "new workspace" rule in `.claude/rules/js-ts.md` (published libraries are the exception); the release check runs in the e2e workflow.
