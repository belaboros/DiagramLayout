# Tasks 0004 · Show / hide grid toggle

- **Plan:** [plan.md](plan.md)

Each task is small enough for one focused session, leaves the repo in a working state, and names how it is checked.
Tick a box only once its check passes. `read:` names the sections of `plan.md` the task needs, besides the approach.

- [x] T1 · [diagram-editor] Write failing tests for the `showGrid` option in `tests/view.test.tsx` (default draws, `false` hides with fill `none`, `true` restores, background still pressable when hidden) — covers AC-1 — read: "Data and interfaces", "Verification map", "Risks and mitigations" — check: `npx vitest run libs/diagram-editor/tests/view.test.tsx` fails only on the new cases
- [x] T2 · [diagram-editor] Add `showGrid?: boolean` to `DiagramEditorProps` and implement it in `diagram-editor.tsx`; document it in the library README — covers AC-1 — read: "Components and files", "Data and interfaces" — check: `npx vitest run libs/diagram-editor` passes
- [x] T3 · [diagram-editor] Run the drag-to-grid, Shift+arrow and snap-to-shape cases of `tests/gestures.test.tsx` with `showGrid` true and false — covers AC-2 — read: "Verification map" — check: `npx vitest run libs/diagram-editor/tests/gestures.test.tsx`
  - Note: the existing "snaps and shows guides" case drops with Alt, so it shows no snapped position; a new case "snaps to another shape (grid %s)" drags without Alt and expects `[10, 300, 100, 60]` for both settings. The library's hidden grid is `showGrid={false}`: no `<pattern>`, `.background` with `fill="none"` and `pointer-events="all"`.
- [x] T4 · [layout-tester] Write failing tests in `tests/app-shell/grid-choice.test.tsx` for storage (stored, nothing, unknown value, throwing storage) and the shortcut (Meta/Ctrl+Shift+G, not in a text field, not on repeat) — covers AC-4, AC-5, AC-7 — read: "Data and interfaces", "Verification map" — check: `npx vitest run grid-choice` fails only on the new cases
- [x] T5 · [layout-tester] Implement `app-shell/use-grid-choice.ts` — covers AC-4, AC-5, AC-7 — read: "Data and interfaces" — check: the T4 storage and shortcut tests pass
- [x] T6 · [layout-tester] Add the "Grid" button to `toolbar.tsx`, wire the hook in `app.tsx`, add the pressed style to `styles.css`; add the unit tests for the button (also with no diagram), the tooltip, and "nothing else changes / not an undo step" — covers AC-3, AC-4, AC-6 — read: "Components and files", "Data and interfaces", "Verification map" — check: `npx vitest run apps/layout-tester`
- [x] T7 · [layout-tester] Write `e2e/grid.spec.ts`: button and shortcut in Chromium and WebKit, remembered after reload and for another file, shown in a fresh context — covers AC-3, AC-4, AC-5 — read: "Verification map", "Risks and mitigations" — check: `npm run e2e -w apps/layout-tester -- grid`
  - Note: the button is `getByRole("button", { name: "Grid" })` with `aria-pressed` `"true"`/`"false"`; hidden means no `<pattern>` in `.diagram-editor`. Storage key `layout-tester.grid` (`"shown"`/`"hidden"`). In the unit tests, Preact 11 removes effect listeners asynchronously after unmount, so `grid-choice.test.tsx` waits for that in `afterEach`.
- [x] T8 · Run the whole gate and fix findings — covers all — read: "Verification map" — check: `npm run lint && npm run typecheck && npm test && pre-commit run --all-files`
