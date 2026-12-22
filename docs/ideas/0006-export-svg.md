# 0006 · Export SVG toolbar button / menu item

- **Status:** done
- **Scope:** system
- **Captured:** 2026-12-21
- **Spec:** [0006-export-svg](../specs/0006-export-svg/spec.md) (approved) · [plan](../specs/0006-export-svg/plan.md) (approved), ADR-1012

## Original idea

> "Add export SVG" toolbar-button / menu item.
>
> Take the functionality from /Users/belaboros/_LOCAL_WORK/my_github/OntologyTools
>
> Modify it if needed.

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
**Q:** [spec · clarifying question] Where should Export SVG live? I propose making it a built-in item of the diagram-editor library, like 'Copy for Draw.io', shown in its toolbar and in its Edit or File-like menu. layout-tester and every other embedding app (OntologyTools too) would then get it.
**Options offered:** Library built-in (Recommended); layout-tester only; Library function only
**A:** Library built-in (Recommended)
**Effect:** Scope `system`: a built-in item and command in `diagram-editor`, shown by `layout-tester`.

### 2026-12-21 · spec · Q2
**Asked by:** Claude
**Q:** [spec · clarifying question] What should the export contain when some shapes are selected? 'Copy for Draw.io' copies only the selected shapes; OntologyTools' Export SVG always exports the whole diagram.
**Options offered:** Always whole diagram (Recommended); Selection, else whole
**A:** Always whole diagram (Recommended)
**Effect:** The export ignores the selection and leaves out selection marks.

### 2026-12-21 · spec · Q3
**Asked by:** Claude
**Q:** [spec · clarifying question] How does the SVG reach the user?
**Options offered:** Download + event (Recommended); Download only; Host decides
**A:** Download + event (Recommended)
**Effect:** The browser downloads the file, and the command event carries the SVG text.

### 2026-12-21 · spec · Q4
**Asked by:** Claude
**Q:** [spec · clarifying question] What should the downloaded file be called?
**Options offered:** Host-given, default diagram.svg (Recommended); Always diagram.svg
**A:** Host-given, default diagram.svg (Recommended)
**Effect:** A host option for the file name, default `diagram.svg`; layout-tester uses the open file's name with `.svg`.

### 2026-12-21 · spec · Q5
**Asked by:** Claude
**Q:** [spec · clarifying question] What background should the exported SVG have? The grid is never exported.
**Options offered:** Transparent (Recommended); White
**A:** Transparent (Recommended)
**Effect:** No background and no grid in the export.

### 2026-12-21 · spec · Q6
**Asked by:** Claude
**Q:** [spec · clarifying question] Where does Export SVG appear? On the toolbar it would sit next to 'Copy for Draw.io'. In menu-bar mode the built-in menus are Edit, View and Layout.
**Options offered:** Toolbar + Edit menu (Recommended); Toolbar + new File menu; Also canvas context menu
**A:** Toolbar + new File menu
**Effect:** A toolbar button after "Copy for Draw.io", and a new built-in "File" menu, first in the menu bar, holding Export SVG. Not in context menus.

### 2026-12-21 · spec · Q7
**Asked by:** Claude
**Q:** [spec · clarifying question] What happens when the diagram is empty (no shapes)?
**Options offered:** Item disabled (Recommended); Enabled, refused with a message
**A:** Item disabled (Recommended)
**Effect:** The item is disabled while the diagram has no shapes.

### 2026-12-21 · spec · Q8
**Asked by:** Claude
**Q:** [spec · clarifying question] Should Export SVG have a keyboard shortcut?
**Options offered:** No shortcut (Recommended); Mod+Shift+E
**A:** No shortcut (Recommended)
**Effect:** No shortcut; listed as a non-goal.

### 2026-12-21 · spec · Q9
**Asked by:** Claude
**Q:** [spec · clarifying question] layout-tester can open one page of a multi-page draw.io file (title 'tree.drawio · Page-2'). What file name should the export get then? (A sample or nothing-open case uses diagram.svg.)
**Options offered:** tree-Page-2.svg (Recommended); tree.svg
**A:** tree-Page-2.svg (Recommended)
**Effect:** FR on file names in layout-tester: base name, a dash, the page name; unsafe characters become `-`.

### 2026-12-21 · spec · Q10
**Asked by:** Claude
**Q:** [spec · clarifying question] Should layout-tester show a message after an export, as it does after Copy for Draw.io?
**Options offered:** No message (Recommended); Short message
**A:** No message (Recommended)
**Effect:** No message after a successful export.

### 2026-12-21 · spec · Q11
**Asked by:** Claude
**Q:** [spec · approval] Do you approve spec 0006 (docs/specs/0006-export-svg/spec.md)? Scope is system: the diagram-editor library and layout-tester. Goal: one click saves the whole diagram, as it looks, as a standalone SVG. Musts: a built-in 'Export SVG' button after Copy for Draw.io and in a new built-in File menu, with no shortcut and not in context menus. It is disabled when the diagram is empty. The SVG has no grid, background, selection or editor marks, is transparent, and is framed by the content plus 20 units. The browser downloads it and the command event carries the SVG text. The host sets the file name (default diagram.svg). layout-tester names it like tree-Page-2.svg and shows no message. One side effect: a host that already uses the id 'file' or 'export-svg' must rename it. There are no open questions.
**Options offered:** Approve; Change something
**A:** Approve
**Effect:** Spec 0006 approved; idea set to specified.

### 2026-12-21 · plan · Q12
**Asked by:** Claude
**Q:** [plan · plan approval] Do you approve plan 0006 (docs/specs/0006-export-svg/plan.md, 12 tasks) and the proposed root ADR-1012? The SVG is written as text from the diagram model by a new DOM-free writer `toSvg` next to toDrawio. It shares its geometry helpers with the canvas views, and a test compares the two. This is instead of cloning the live canvas as OntologyTools does, which would break ADR-1009's DOM-free controller. The `command` event gets a new optional `svg: { text, fileName }` field rather than widening `detail`, so TypeScript hosts keep compiling. The new host option is `svgFileName`. In layout-tester, a pasted diagram is also named diagram.svg (the spec doesn't name that case). The library's own test page and one unit test use a host menu `file`; they drop it, and their items move into the built-in File menu.
**Options offered:** Approve plan and ADR; Change something
**A:** Approve plan and ADR
**Effect:** Plan 0006 approved; ADR-1012 accepted; idea set to planned.

### 2026-12-22 · implement · Q1
**Asked by:** Claude
**Q:** [implement · task check] T1 (geometry of the views moved into `view/drawn.ts`) passes every unit test, but its e2e check could not run in the agent sandbox (Playwright's browsers in `~/Library/Caches/ms-playwright` can't be read there). How should T1 be confirmed?
**Options offered:** Run e2e now (Recommended); Defer to T8; Accept on unit tests
**A:** Run e2e now (Recommended); npm execution was enabled and the sandbox turned off, so Claude ran `npm run e2e` itself.
**Effect:** `npm run e2e` passed in both workspaces (80 and 38 passed, 2 skipped); T1 ticked.
