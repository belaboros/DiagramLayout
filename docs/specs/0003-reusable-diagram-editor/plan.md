# Plan 0003 · Reusable diagram editor for applications in other repos

- **Status:** approved
- **Spec:** [spec.md](spec.md)
- **Last updated:** 2026-12-21

## Approach
Three parts, built in this order:

1. **Controller and items (no DOM).** A new `createEditor(options)` in `diagram-editor` owns everything the tester's hooks own today: the [session](../../../libs/diagram-editor/src/session/session.ts), viewport, pane size, grid, algorithm and saved marker. It also holds the host items, commands and events ([ADR-1009](../../architecture/adr/1009-editor-host-api-on-a-framework-neutral-controller.md)). A pure `resolveItems(builtIns, options, state)` turns built-ins plus host items into the shown toolbar, menus and context menus, with enabled, pressed and checked states. Most acceptance criteria are tested here, in Vitest without a browser.
2. **Chrome (Preact).** `<Editor editor>` draws the chosen chrome, the existing canvas `DiagramEditor` and the context menu, using scoped styles. `mount(element, options)` is `createEditor` plus `render`. A shared page-wide shortcut listener routes keys to the last active editor. The tester's [toolbar](../../../apps/layout-tester/src/app-shell/toolbar.tsx), [layout-button](../../../apps/layout-tester/src/app-shell/layout-button.tsx), [use-view](../../../apps/layout-tester/src/app-shell/use-view.ts), the undo keys in [use-tester](../../../apps/layout-tester/src/app-shell/use-tester.ts) and the key listener in [use-grid-choice](../../../apps/layout-tester/src/app-shell/use-grid-choice.ts) move into the library or go away. The tester keeps files, paste, messages and the grid's storage.
3. **Packaging and release.** Build `diagram-editor` with `tsc` like edge-layouter, make both public, add a release check, a size check, a version check and a tag workflow ([ADR-1007](../../architecture/adr/1007-publish-the-libraries-to-npm-in-lockstep.md), [ADR-1008](../../architecture/adr/1008-release-by-tag-with-trusted-publishing.md)).

The right button today always pans ([press.ts](../../../libs/diagram-editor/src/view/press.ts)). It becomes "pan if it moves, else open the context menu", the way draw.io does it, so panning keeps working.

## Alternatives considered
- **State stays in hooks; `mount` wraps them.** Less code, but non-Preact hosts would need commands and events that reach into component state (ADR-1009).
- **Shadow DOM custom element.** Isolates styles, but retargeted events break [use-gestures.ts](../../../libs/diagram-editor/src/view/use-gestures.ts) and the tester's jsdom tests (ADR-1009).
- **Host-ordered built-ins.** Rejected in idea Q20; the default toolbar order is the tester's.
- **Vite library build.** One minified file, but a second build path. `tsc` stays the build; Vite only measures the size (ADR-1007).

## Components and files
All paths are under `libs/diagram-editor/src/` unless named otherwise. Each new folder has one responsibility.

| Path | New/changed | Responsibility |
|------|-------------|----------------|
| `controller/` (`create-editor.ts`, `events.ts`, `commands.ts`) | new | Holds one editor's state and runs its commands and events |
| `items/` (`built-ins.ts`, `types.ts`, `resolve.ts`, `validate.ts`) | new | Merges built-in and host items into the shown toolbar, menus and context menus |
| `shortcuts/` (`parse.ts`, `dispatch.ts`) | new | Parses, shows and dispatches shortcuts page-wide to the last active editor |
| `chrome/` (`toolbar.tsx`, `menu-bar.tsx`, `menu.tsx`, `context-menu.tsx`, `item.tsx`, `roving.ts`, `styles.ts`) | new | Draws items as an ARIA toolbar, menu bar and menus with scoped styles |
| `editor.tsx`, `mount.ts` | new | `<Editor>` and `mount` entry points on a controller |
| `view/press.ts`, `gestures.ts`, `props.ts`, `diagram-editor.tsx` | changed | Right click without moving → `onContextMenu(target, point)`; optional prop |
| `view/keys.ts` | changed | Cmd/Ctrl+A leaves the canvas keys (now a shortcut) |
| `index.ts` | changed | Adds the new exports; all current ones stay (FR-9) |
| `libs/diagram-editor/{package.json,tsconfig.build.json,README.md}` | changed | Build, peer Preact, public; embedding guide (FR-6) |
| `libs/diagram-editor/tests/package/{check.ts,size.ts}` | new | Release check (FR-5) and size check (AC-22) |
| `libs/diagram-editor/e2e/page/{mount.html,mount.ts,two.html}` | new | Pages for `mount`, a menu bar host and two editors |
| `libs/edge-layouter/{package.json,README.md}` | changed | Public; install section |
| `tools/release/check-versions.mjs` (+ `.test.mjs`) | new | Lockstep check (AC-2), also a pre-commit hook |
| `.github/workflows/release.yml`, `docs/releasing.md` | new | Tag release with dry run (FR-4); bootstrap and recovery steps |
| `apps/layout-tester/src/app-shell/` | changed | `app.tsx` uses `<Editor>` with host items Open… and the file name; `toolbar.tsx`, `layout-button.tsx`, `use-view.ts` deleted; `use-grid-choice.ts` keeps storage only; `copy.ts` maps copy outcomes to messages |

## Data and interfaces
The types live in `items/types.ts` and `controller/create-editor.ts`, and the README lists them all (AC-4). Only the shape is given here:

- **`EditorOptions`**: `diagram?`, `chrome?: "toolbar" | "menubar" | "none"` (default toolbar), `hide?: string[]` (item or menu ids), `items?: HostItem[]`, `menus?: { id, label, place? }[]`, `contextMenu?: { shape?, edge?, canvas?: HostItem[] }`, `grid?: boolean`, `algorithm?: string`.
- **`HostItem`**: `{ id, kind: "button" | "toggle" | "dropdown" | "picker" | "status", label, icon?, tooltip?, disabled?, pressed?, choices?, value?, shortcut?, className?, place?: "start" | "end" | { before | after: id }, menu?: id, action?(context) }`. `context` is `{ id }` for a shape or edge and `{ point }` for the canvas.
- **Built-in ids**: `layout`, `undo`, `redo`, `select-all`, `copy`, `fit`, `zoom-in`, `zoom-out`, `grid`; menus `edit`, `view`, `layout`. The tester's labels stay ("Layout Edges", "Choose the algorithm", "Zoom in" shown as "+"…), so its e2e selectors keep working.
- **Controller** (also the handle of `mount`): `setOptions(partial)`, `open`, `diagram()`, `selection()`, `select(ids)` and `centreOn(ids)` return `{ unknown: string[] }`, `run(id, arg?)`, `markSaved()`, `on(event, listener) → off`. `mount` adds `destroy()`.
- **Events**: `change { diagram, saved }`, once per session step, also on undo and redo; `saved` compares with the marked diagram by identity, which history keeps. `selection { ids }`, `view { viewport, grid }`, `command { id, ok, detail? }` (copy: `{ shapes, edges }` or `refused: "empty" | "edge-alone"`), `error { id, error }` when a host action or a built-in throws. With no `error` listener the error goes to `reportError`.
- **Shortcuts**: written `"Mod+Shift+S"`; `Mod` is Cmd on macOS and Ctrl elsewhere, using `isMac` in [selection.ts](../../../libs/diagram-editor/src/view/selection.ts). They are shown as "⌘⇧S" or "Ctrl+Shift+S". `preventDefault` runs only when an enabled, shown item takes the key.
- **Theme**: `--de-*` properties on the root (`--de-toolbar-bg`, `--de-grid-minor`, `--de-grid-major`, `--de-selection`…). [CanvasGrid](../../../libs/diagram-editor/src/view/canvas-grid.tsx) and the overlays read them through `var()` with today's [CANVAS](../../../libs/diagram-editor/src/view/look.ts) colours as fallbacks.
- **Tester mapping**: grid from `localStorage` goes into `grid`, and the `view` event writes it back. Its `command` events for `copy` and `layout` become today's messages; a successful layout clears them, as now.

## Architecture impact
- **System level:** no app, library or dataset is added, and no new `reads`/`writes`/`mayDependOn` edges. The responsibility of `diagram-editor` in the root `components.json` becomes "Draws and edits a neutral diagram, with a configurable toolbar or menu bar, for embedding in any web page." Then run `tools/monorepo/system-map.sh` and update `architecture.md` section 2, where other applications now install it from npm. No contract changes, no base env variables.
- **App level:** `app-shell` loses the toolbar. Its responsibility in `apps/layout-tester/docs/architecture/components.json` and `architecture.md` becomes "Offers the file browser, page choice, messages, paste and copy messages around the embedded editor and its toolbar."
- **Components added/changed:** library folders `controller`, `items`, `shortcuts`, `chrome` (dependencies `chrome → items, shortcuts, controller`; `controller → session, edits, view/viewport, drawio`; no cycles, checked by `npm run boundaries`). App `app-shell` changes.
- **ADRs:** [1007](../../architecture/adr/1007-publish-the-libraries-to-npm-in-lockstep.md), [1008](../../architecture/adr/1008-release-by-tag-with-trusted-publishing.md) (superseded by [1010](../../architecture/adr/1010-release-re-run-publishes-only-the-missing-package.md) after the review, idea Q26), [1009](../../architecture/adr/1009-editor-host-api-on-a-framework-neutral-controller.md) (root, proposed until this plan is approved).
- **App environment variables / new languages:** none. `.claude/rules/js-ts.md` gets the release commands and the exception for public libraries.

## Verification map
Unit tests are under `libs/diagram-editor/tests/` (`npx vitest run libs/diagram-editor`); e2e runs with `npm run e2e -w libs/diagram-editor` in Chromium and WebKit.

| Acceptance criterion | How it is verified (test name / command) |
|----------------------|------------------------------------------|
| AC-1 | `npm run check:release`: packs both, installs them (`--prefer-offline`) into a temp Preact host, runs `tsc`, `npm ls preact` shows exactly one, and drags a shape in Chromium and WebKit |
| AC-2 | `tools/release/check-versions.test.mjs` (equal, < 1.0.0, exact pin; each wrong case fails) and the `release-versions` pre-commit hook |
| AC-3 | `release.yml` run by `workflow_dispatch` with dry-run on a matching version, and once with a wrong tag (verify job fails, publish skipped); `grep -L NPM_TOKEN`; zizmor hook. Recorded in `docs/releasing.md` |
| AC-4 | `tests/readme.test.ts`: every exported built-in id, item kind, command, event and `--de-*` name appears in the README; `check:release` compiles the README example |
| AC-5 | e2e `mount.spec.ts` on `mount.html` (no Preact import): shows, `setOptions` changes items, `destroy()` leaves the element empty and Cmd/Ctrl+Z then runs nothing |
| AC-6 | `tests/exports.test.ts`: a fixed list of today's exports, each still defined |
| AC-7 | `tests/chrome.test.tsx` "chrome": toolbar / menubar / none / omitted |
| AC-8 | `tests/controller.test.ts` "built-ins": each `run(id)` equals the old tester call (undo, fit = `fitView`, zoom around the centre…); enabled states with and without a diagram; e2e of the tester keeps covering them |
| AC-9 | `tests/resolve.test.ts` "hide" (copy out of toolbar, Edit and context menu; View menu gone); `tests/shortcuts.test.ts` hidden undo |
| AC-10 | `tests/chrome.test.tsx` "host items": one of each kind; `setOptions` changes label, pressed, disabled, value without a new root node |
| AC-11 | `tests/resolve.test.ts` "placement": after `redo`, at start, in the Edit menu; unknown anchor goes to the end and warns; duplicate id throws |
| AC-12 | `tests/chrome.test.tsx` "menu bar": File, Edit, View, Layout order, checked Grid, marked algorithm, picker submenu, status at end, shortcut text |
| AC-13, AC-14 | `tests/shortcuts.test.ts` (Mac and other platforms, text field, host Cmd+A wins, disabled) + e2e `shortcuts.spec.ts` (Cmd+S in both browsers) |
| AC-15 | e2e `context-menu.spec.ts`: right click selects, menu items, host action gets id or point, Escape; right drag still pans |
| AC-16 | `tests/controller.test.ts` "commands": select + centreOn keep zoom when it fits, middle in pane middle; unknown ids reported, nothing changes |
| AC-17 | `tests/controller.test.ts` "events": the drag → undo → redo sequence with saved flags; e2e `mount.spec.ts` counts one change per drag |
| AC-18 | e2e `theme.spec.ts`: host stylesheet colours toolbar and grid; computed styles of a sibling element are equal with and without the editor |
| AC-19 | e2e `two.spec.ts` on `two.html`: edit one, Cmd/Ctrl+Z after clicking it, only it and its listeners change |
| AC-20 | `npm run e2e -w apps/layout-tester` unchanged + `apps/layout-tester/tests/app-shell/app.test.tsx` checks the toolbar names in order |
| AC-21 | e2e `keyboard.spec.ts`: Tab, arrows, Enter, Escape in toolbar and menu bar; `tests/chrome.test.tsx` every item has an accessible name |
| AC-22 | `npm run check:size -w libs/diagram-editor` (Vite build, minified, preact and edge-layouter external, < 150 kB); also in the e2e workflow |
| All | `pre-commit run --all-files`, `npm run e2e`, `npm run check:release` |

## Risks and mitigations
- **The tester's e2e tests rely on the old markup** (names, `.file-name`, `menuitemradio`) → built-ins keep the labels, and host items accept `className`. T12 runs the tester's e2e suite before T13 deletes anything.
- **Right-click menu fights panning** → open it on release without moving, and test both in e2e.
- **Browser keeps Cmd+S or Cmd+Shift+G** → spec edge case; the button still works; e2e documents it per browser.
- **The packed check needs Preact** → it installs with `--prefer-offline`: the tarball comes from the cache `npm ci` filled, but the registry metadata for `preact@<version>` is not cached by `npm ci`, so a fresh CI runner fetches it (found in CI on 2026-12-21, idea Q28).
- **The second publish fails after the first** → dry-run both first; recovery in `docs/releasing.md` (ADR-1008).
- **Complexity limits in the chrome** → small components per item kind; `npm run lint` per task.

## Out of scope for this plan
- Adoption in OntologyTools and everything in the spec's non-goals. Running the bootstrap release itself: the user does that after merge, following `docs/releasing.md`.
