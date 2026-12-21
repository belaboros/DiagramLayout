# 0004 · Show / hide grid toggle

- **Status:** done
- **Scope:** system
- **Captured:** 2026-12-21
- **Spec:** [0004-show-hide-grid-toggle](../specs/0004-show-hide-grid-toggle/spec.md) (approved), [plan](../specs/0004-show-hide-grid-toggle/plan.md) (approved)

## Original idea

> Add optionto show / hide grid toggle
>
> NOTE: snap to grid stays as it is, but the user can hide the grid to present the final diagram.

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

### 2026-12-21 · spec · Q1
**Asked by:** Claude
**Q:** [spec · scope] The grid is drawn by the diagram-editor library, and the tester's toolbar is in layout-tester. I propose scope 'system': the library gets an option to hide the grid (so any app embedding it can use it), and layout-tester gets a toolbar toggle. No datasets are read or written. Is that right?
**Options offered:** System: lib + tester (Recommended) · layout-tester only
**A:** System: lib + tester (Recommended)
**Effect:** Scope set to `system`; the spec lives in `docs/specs/0004-show-hide-grid-toggle/` and covers `diagram-editor` and `layout-tester`.

### 2026-12-21 · spec · Q2
**Asked by:** Claude
**Q:** [spec · clarifying question] When the grid is hidden, what else should disappear to 'present the final diagram'?
**Options offered:** Only the grid (Recommended) · Grid and selection · Grid, handles and guides
**A:** Only the grid (Recommended)
**Effect:** Only the grid lines are hidden; selection handles and snap guides still show. A full presentation mode is a non-goal.

### 2026-12-21 · spec · Q3
**Asked by:** Claude
**Q:** [spec · clarifying question] Should the show/hide choice be remembered?
**Options offered:** Remember across reloads (Recommended) · Per opened page only · Per diagram
**A:** Remember across reloads (Recommended)
**Effect:** The tester stores the choice in the browser; the grid is shown the first time.

### 2026-12-21 · spec · Q4
**Asked by:** Claude
**Q:** [spec · clarifying question] How should the user toggle it?
**Options offered:** Toolbar button + shortcut (Recommended) · Toolbar button only
**A:** Toolbar button + shortcut (Recommended)
**Effect:** A toolbar toggle that shows its state, plus a keyboard shortcut.

### 2026-12-21 · spec · Q5
**Asked by:** Claude
**Q:** [spec · clarifying question] Which keyboard shortcut should show/hide the grid? It would work anywhere in the tester except while typing in a text field.
**Options offered:** G (Recommended) · Cmd/Ctrl+' (described as draw.io's own grid shortcut) · Both
**A:** "Same as the keyboard shortcut in Draw.io" (and, in a follow-up message: "Same as the shortcut in Draw.io.")
**Effect:** The shortcut is draw.io's: Cmd+Shift+G on macOS, Ctrl+Shift+G elsewhere. Correction: the option offered as draw.io's shortcut, Cmd/Ctrl+', was wrong (that is Figma's); Claude told the user so. FR-4 uses Cmd/Ctrl+Shift+G.

### 2026-12-21 · spec · Q6
**Asked by:** Claude
**Q:** [spec · clarifying question] Should the grid toggle work when no diagram is open (empty canvas)? Fit and zoom are disabled then.
**Options offered:** Always enabled (Recommended) · Disabled when empty
**A:** Always enabled (Recommended)
**Effect:** The toggle is always enabled; the choice holds for the next diagram opened.

### 2026-12-21 · spec · Q7
**Asked by:** Claude
**Q:** [spec · approval] Do you approve spec 0004? Scope: system (diagram-editor library and layout-tester). Goals: hide the grid to present a diagram; snapping stays exactly as it is; other apps that embed the editor can hide it too. Must-haves: FR-1 a library option to draw or hide the grid (drawn by default); FR-2 snapping unchanged; FR-3 a 'Grid' toggle button in the toolbar that shows its state and works with no diagram open; FR-4 draw.io's shortcut, Cmd/Ctrl+Shift+G (not while typing in a text field); FR-5 the choice is remembered in the browser, shown the first time; FR-6 toggling changes nothing else and is not an undo step. Known risk: in Chrome and Safari on macOS, Cmd+Shift+G is 'Find previous', so the tester takes it over. Open questions: none.
**Options offered:** Approve · Change something
**A:** Approve
**Effect:** Spec 0004 set to `approved`; idea set to `specified`; both indexes updated.

### 2026-12-21 · plan · Q8
**Asked by:** Claude
**Q:** [plan · plan approval] Do you approve plan 0004 (docs/specs/0004-show-hide-grid-toggle/plan.md and tasks.md)? Library: the editor gets an optional showGrid setting, on by default. When it is off, no grid pattern is drawn, and the background stays transparent but still reacts to clicks and drags. The tester: a new useGridChoice hook in app-shell keeps the choice in local storage (key layout-tester.grid; anything unknown or a storage error means 'shown'). It listens for Cmd/Ctrl+Shift+G anywhere on the page, but not in text fields or while the keys are held down. A 'Grid' button with a pressed state sits after the zoom buttons. No new components, dependencies, ADRs or env variables. 8 tasks, test-first, with unit tests in jsdom and an e2e grid.spec.ts in Chromium and WebKit.
**Options offered:** Approve · Change something
**A:** Approve
**Effect:** Plan 0004 set to `approved`; idea set to `planned`; ideas index updated.
