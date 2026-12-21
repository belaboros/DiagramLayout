# Plan 0004 · Show / hide grid toggle

- **Status:** approved
- **Spec:** [spec.md](spec.md)
- **Last updated:** 2026-12-21

## Approach
Two small changes, one per side of the library boundary:

1. **`diagram-editor`** gets one optional prop, `showGrid?: boolean` (default `true`), on `DiagramEditorProps` ([props.ts](../../../libs/diagram-editor/src/view/props.ts)). In [diagram-editor.tsx](../../../libs/diagram-editor/src/view/diagram-editor.tsx), when it is `false`, `<CanvasGrid>` is not rendered and the `rect.background` gets `fill="none"` plus `pointer-events="all"`, so the canvas shows the embedder's own background (the same colour that shows between the grid lines today) and still takes presses for rubber-band selection, deselecting and panning. Snapping reads only `CANVAS.gridStep` in [snap.ts](../../../libs/diagram-editor/src/view/snap.ts) and [keys.ts](../../../libs/diagram-editor/src/view/keys.ts), never the drawn pattern, so FR-2 holds by construction; tests prove it.
2. **`layout-tester`** gets a hook `useGridChoice` in a new file `app-shell/use-grid-choice.ts` that owns the choice: it reads it once from `localStorage`, writes it on every toggle, and listens on `document` for Cmd/Ctrl+Shift+G. `App` calls the hook, passes `showGrid` to `<DiagramEditor>` and the choice to `<Toolbar>`, which draws a "Grid" button with `aria-pressed`. The choice lives outside the session and the viewport, so toggling cannot touch the diagram, selection, viewport or undo history (FR-6).

Why this design: the library only learns a rendering flag (no state, no storage), which keeps it as stateless as it is today (its header comment: "every change goes out through a callback"); everything the tester remembers stays in the tester.

## Alternatives considered
- **Hide the grid with CSS from the tester** (e.g. `.diagram-editor .background { fill: none }`): no library change, but it is not a public option (FR-1, scenario 3) and depends on internal class names.
- **Keep the pattern and make its lines transparent**: keeps one render path, but leaves an invisible pattern that is still recomputed on every pan/zoom, and a test can't tell "no lines" from "invisible lines" as simply.
- **Prop shaped as `grid?: "shown" | "hidden"`**: room for a later "dots" style, but nothing asks for it; a boolean reads more simply for callers.
- **Put the choice into `useTester` / the `Tester` interface**: `useTester` is already the largest hook; a separate hook keeps it cohesive and is unit-testable alone.

## Components and files
| Path | New/changed | Responsibility |
|------|-------------|----------------|
| `libs/diagram-editor/src/view/props.ts` | changed | `showGrid?: boolean`, documented: default `true`, snapping unaffected |
| `libs/diagram-editor/src/view/diagram-editor.tsx` | changed | Leaves out `CanvasGrid` and fills the background with `none` (still pressable) when `showGrid === false` |
| `libs/diagram-editor/README.md` | changed | Mentions the option in "Embed it" |
| `libs/diagram-editor/tests/view.test.tsx`, `tests/gestures.test.tsx` | changed | AC-1, AC-2 |
| `apps/layout-tester/src/app-shell/use-grid-choice.ts` | new | Holds whether the grid is shown, remembered in local storage, toggled by Cmd/Ctrl+Shift+G |
| `apps/layout-tester/src/app-shell/toolbar.tsx` | changed | "Grid" toggle button |
| `apps/layout-tester/src/app-shell/app.tsx` | changed | Wires the hook to toolbar and editor |
| `apps/layout-tester/src/app-shell/styles.css` | changed | Look of a pressed toolbar button |
| `apps/layout-tester/tests/app-shell/grid-choice.test.tsx` | new | AC-3 to AC-7 in jsdom |
| `apps/layout-tester/e2e/grid.spec.ts` | new | AC-3 to AC-5 in Chromium and WebKit |

## Data and interfaces
- **Library prop:** `showGrid?: boolean`; `undefined` or `true` → lines drawn exactly as today; `false` → no `<pattern>` element, background `fill="none"`. No new export.
- **Hook:** `useGridChoice(): { shown: boolean; toggle: () => void }`.
  - **Storage:** key `layout-tester.grid`, values `"shown"` / `"hidden"`. Anything else, `null`, or a thrown `getItem` → shown. `setItem` errors are caught and ignored (AC-7); the in-memory state still flips.
  - **Shortcut:** `keydown` on `document` with `(metaKey || ctrlKey) && shiftKey && key.toLowerCase() === "g"` (`key` is `"G"` with Shift), same modifier rule as `useUndoKeys` in [use-tester.ts](../../../apps/layout-tester/src/app-shell/use-tester.ts). Ignored when `event.target` is an `input`, `textarea`, `select` or content-editable element, and when `event.repeat` (holding the keys must not flicker). Otherwise `preventDefault()` (takes "Find previous" over, spec edge case) and toggle. It is not tied to the editor's focus, so it works with no diagram open and during a drag.
- **Button:** `<button type="button" aria-pressed={shown} title="Show or hide the grid (Cmd/Ctrl+Shift+G)">Grid</button>`, never disabled; placed after the zoom buttons (it is a view control like them). Tooltip wording follows the existing "Undo (Cmd/Ctrl+Z)".
- **CSS:** `.toolbar button[aria-pressed="true"] { background: var(--hover); border-color: … }`, in the style of the existing rules.

## Architecture impact
- **System level:** no apps, libraries or datasets added; no new `reads` / `writes` / `mayDependOn` edges (`layout-tester → diagram-editor` exists); no contract changes; no base env variables. `tools/monorepo/system-map.sh` needs no run; the gate checks it anyway.
- **App level:** all new code is in the existing `app-shell` component, whose responsibility ("Offers the toolbar, …") already covers it. `apps/layout-tester/docs/architecture/components.json` and `architecture.md` stay unchanged.
- **Components added/changed:** library `diagram-editor` (view), app component `app-shell`.
- **New dependencies between components:** none.
- **ADRs:** none. A backward-compatible optional prop and a UI preference in local storage are not architecturally significant: no boundary, technology or shared data changes.
- **App environment variables:** none.
- **New languages:** none (TS/TSX, CSS already registered).

## Verification map
| Acceptance criterion | How it is verified (test name / command) |
|----------------------|------------------------------------------|
| AC-1 | `npx vitest run libs/diagram-editor/tests/view.test.tsx`, describe "grid": no prop → one `pattern` and background fill `url(#…-grid)`; `showGrid={false}` → no `pattern`, fill `none`; re-render with `true` → pattern back. Plus: with the grid hidden, a press on the background still deselects / starts a rubber band. |
| AC-2 | `npx vitest run libs/diagram-editor/tests/gestures.test.tsx`, "snapping, keys and scrolling": the existing drag-to-grid, Shift+arrow and snap-to-shape cases run under `it.each([true, false])` for `showGrid` and must give the same positions. |
| AC-3 | `npx vitest run apps/layout-tester/tests/app-shell/grid-choice.test.tsx`: click "Grid" → `aria-pressed="false"` and no `pattern` in the editor; click again → `"true"` and pattern back; same with no diagram open (button enabled, state flips). E2E `npm run e2e -w apps/layout-tester -- grid`: the same in Chromium and WebKit. |
| AC-4 | Unit: `keydown` on `document` with Meta+Shift+G and with Ctrl+Shift+G toggles; the same keys dispatched from an `<input>` and a `contenteditable` don't; a `repeat` event doesn't; `title` contains "Cmd/Ctrl+Shift+G". E2E: `page.keyboard.press("ControlOrMeta+Shift+G")` toggles in both browsers. |
| AC-5 | E2E `grid.spec.ts`: hide, `page.reload()`, open another file → still hidden (button not pressed, no pattern); a fresh context → shown. Unit: stored `"hidden"` → hidden; nothing or `"banana"` stored → shown. |
| AC-6 | Unit `grid-choice.test.tsx`: open a diagram, select a shape, zoom in, move it with an arrow key (one edit), toggle → the `.viewport` transform, the selected `data-id` and the shape position are unchanged; press Undo → the move is undone, the grid stays as toggled. |
| AC-7 | Unit: `vi.spyOn(Storage.prototype, "getItem"/"setItem")` throwing → render shows the grid, toggle hides it, no `.message.problem`, nothing thrown; a new `App` render (the reload) → shown. |
| All | `npm run lint`, `npm run typecheck`, `npm test` (≥ 80 % lines), `pre-commit run --all-files`. |

## Risks and mitigations
- **`fill="none"` stops the background from taking presses** (SVG `pointer-events` defaults to painted areas) → `pointer-events="all"` on the rect, and the AC-1 unit test presses the background with the grid hidden.
- **A browser keeps Cmd+Shift+G for itself** → `preventDefault()` on `keydown`; the e2e test runs in Chromium and WebKit; if one refuses, the button still works (spec edge case) and the test documents it.
- **The `Toolbar` props grow** → it gets one more prop (`grid`), not the whole hook; complexity limits are checked by `npm run lint`.

## Out of scope for this plan
- A presentation mode, snapping on/off, grid step, per-diagram memory, anything in the draw.io copy (spec non-goals).
