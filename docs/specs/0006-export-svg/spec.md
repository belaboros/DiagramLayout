# Spec 0006 · Export SVG toolbar button / menu item

- **Status:** implemented
- **Scope:** system (library `diagram-editor`, app `layout-tester`)
- **Idea:** [0006-export-svg](../../ideas/0006-export-svg.md)
- **Last updated:** 2026-12-21

## Problem
Today the only way to get a diagram out of the editor is "Copy for Draw.io", which needs draw.io to turn it into a picture. A user who wants to put a laid-out diagram into a document, a slide or a web page has to take a screenshot, which is blurry and includes the grid and the selection. OntologyTools' ontology diagram editor already has an "Export SVG" button that saves the diagram as it looks; `diagram-editor` should offer the same, so that `layout-tester` and every application that embeds the editor get it (idea: "Take the functionality from OntologyTools. Modify it if needed").

## Goals
- One click saves the whole diagram, as it looks, as an SVG file that other programs open.
- Every application that embeds `diagram-editor` gets the item without writing export code, and can name the file or hide the item.
- A host can also get the SVG text, to save it its own way.

## Non-goals
- Exporting only the selected shapes (idea Q2): the export is always the whole diagram.
- Other formats (PNG, PDF), export options (margin, scale, background colour), or a shortcut (idea Q8).
- Embedding fonts: text names its font, and the viewing program draws it with that font or a fallback.
- Changing OntologyTools to use the library's export; that is work in the other repo.
- Writing next to the opened file on disk: `layout-tester` still writes nothing; the browser saves the download.

## Users and scenarios
1. As an algorithm developer, I want to export the laid-out diagram as SVG, so that I can put a sharp picture of it into a report or a slide.
2. As an algorithm developer comparing layouts, I want the file named after the diagram (and its page), so that exports of different diagrams don't overwrite or confuse each other.
3. As a developer of an application that embeds `diagram-editor`, I want Export SVG to come with the editor, with the file name I choose, and I want the SVG text in an event, so that I can also save it on my server.

## Functional requirements
| ID   | Requirement | Priority (must/should/could) |
|------|-------------|------------------------------|
| FR-1 | **Built-in item.** `diagram-editor` has a built-in button item "Export SVG", with no shortcut. In toolbar mode it comes right after "Copy for Draw.io". In menu-bar mode it is in a new built-in "File" menu, which comes first among the built-in menus (idea Q6). It is in no context menu. Hosts can hide the item and the File menu by their ids, like every built-in. | must |
| FR-2 | **Disabled when empty.** The item is disabled while the diagram has no shapes, and enabled as soon as it has one (idea Q7). | must |
| FR-3 | **Whole diagram, as it looks.** The export holds every shape, frame, edge, arrowhead and label of the diagram with the looks the canvas shows (colours, line widths, dashes, fonts, text positions), whatever is selected (idea Q2). | must |
| FR-4 | **Nothing of the editor.** The export holds no grid, no background, no selection outline, handle, snap guide, rubber band or press band, and no reference to the editor's CSS custom properties; the space around the diagram is transparent (idea Q5). | must |
| FR-5 | **Framed by the content.** The picture is framed by the diagram's content bounds plus a margin of 20 diagram units on every side, at 1 diagram unit = 1 px, whatever the zoom and pan of the canvas. | must |
| FR-6 | **A valid, standalone file.** The file is UTF-8 SVG with an XML declaration that parses as XML, uses only the SVG namespace, and refers to nothing outside itself (no links to style sheets, images or ids of the page). | must |
| FR-7 | **Download.** Running the item makes the browser download the file with the type `image/svg+xml` (idea Q3). | must |
| FR-8 | **File name.** A host option sets the file name; when it is left out, the file is `diagram.svg`. A name without `.svg` at the end gets it added (idea Q4). | must |
| FR-9 | **SVG in the event.** After an export, the editor's `command` event for the item reports success and carries the SVG text and the file name, so a host can save it another way (idea Q3). | must |
| FR-10 | **Nothing else changes.** Exporting does not change the diagram, the selection, the viewport or the undo and redo history. | must |
| FR-11 | **layout-tester names the file.** The tester names the export after the open diagram: the file name without its last extension, plus `.svg` (`tree.drawio` → `tree.svg`); for one page of a multi-page file, a dash and the page name are added (`tree-Page-2.svg`). Characters a file name cannot hold (`/ \ : * ? " < > |` and control characters) become `-`. With the sample or no file opened, it is `diagram.svg` (idea Q9). | must |
| FR-12 | **No message.** The tester shows no message after a successful export (idea Q10). | must |

## Apps and shared data affected
- **Library `diagram-editor`:** gains the built-in item `export-svg`, the built-in menu `file`, the file-name option, and the SVG text in the `command` event (FR-1 to FR-10). Additive: existing hosts get the new item and menu, and can hide them; no existing option, item or event changes meaning. One exception: a host that already uses the id `file` or `export-svg` for its own menu or item now gets the existing "id taken by a built-in" error and must rename it; this goes into the release notes. The code is adapted from OntologyTools (`apps/ontology-diagram-editor/src/ui/diagram/export.ts`, Apache 2.0), with a note of its origin as for `view/look.ts`.
- **App `layout-tester`:** passes the file name of FR-11 and shows no message (FR-12).
- **Library `edge-layouter`:** not touched.
- **Datasets:** none read or written; no contract changes. No base environment variables. No other app in this repo depends on the change; npm users of `diagram-editor` see the new item after they upgrade.

## Non-functional requirements
- **Speed:** exporting a diagram of 500 shapes and 800 edges takes less than 1 second in Chromium on a developer laptop.
- **Accessibility:** the item is a real button or menu entry with the accessible name "Export SVG", usable with the keyboard, and its disabled state is exposed.
- **Size:** the editor package stays within its size budget (`npm run check:size -w libs/diagram-editor`).
- **Safety:** labels are written as text, never as markup; a label holding `<`, `&` or `]]>` stays a valid file showing that text.

## Acceptance criteria
- [x] AC-1 (FR-1): Given the editor in toolbar mode, then an "Export SVG" button directly follows "Copy for Draw.io". Given menu-bar mode, then the first built-in menu is "File" and holds "Export SVG". The shape, edge and canvas context menus have no Export SVG. With `hide: ["export-svg"]` the item is gone; with `hide: ["file"]` the File menu is gone.
- [x] AC-2 (FR-2): Given an empty diagram, then the item is disabled; when a diagram with one shape is opened, it is enabled.
- [x] AC-3 (FR-3): Given a diagram with shapes, a frame, edges with labels and arrowheads, and a selection, when exported, then every shape and every edge has an element in the file, every label text is present, and the fill, stroke, stroke width, dash and font attributes of each match those on the canvas.
- [x] AC-4 (FR-4): Given the grid shown, a selected shape and a selected edge, when exported, then the file has no grid pattern, background rectangle, selection outline, handle, guide, rubber band or edge band, and no `var(--de-` anywhere.
- [x] AC-5 (FR-5): Given a canvas zoomed to 50 % and panned, when exported, then the root's `viewBox` is the content bounds grown by 20 on every side, `width` and `height` equal the `viewBox` size, and no zoom or pan transform is in the file.
- [x] AC-6 (FR-6): Given an export, then it starts with `<?xml version="1.0" encoding="UTF-8"?>`, parses with `DOMParser` as `image/svg+xml` without a `parsererror`, its root is in the SVG namespace (declared once), and it holds no `href` to anything outside the file and no `<link>`.
- [x] AC-7 (FR-7, FR-8): Given no file-name option, when Export SVG is pressed, then one download named `diagram.svg` of type `image/svg+xml` starts. Given the option `"report"`, the download is `report.svg`; given `"report.svg"`, it is `report.svg`. In Chromium and WebKit the downloaded file parses as SVG and holds every label (end-to-end).
- [x] AC-8 (FR-9): Given a listener on `command`, when Export SVG runs, then it gets `id: "export-svg"`, `ok: true`, and the same SVG text and file name as the download.
- [x] AC-9 (FR-10): Given a zoomed diagram with a selection, after one edit, when exported, then diagram, selection and viewport are unchanged and Undo undoes the edit.
- [x] AC-10 (FR-11): Given the tester, when `tree.drawio` is opened and exported, then the file is `tree.svg`; for page `Page-2` of a multi-page file, `tree-Page-2.svg`; for a page named `a/b:c`, `tree-a-b-c.svg`; for the sample, `diagram.svg`.
- [x] AC-11 (FR-12): Given the tester, when Export SVG succeeds, then no message is shown.
- [x] AC-12 (Speed): Given a generated diagram of 500 shapes and 800 edges, then exporting it takes less than 1 second in Chromium.
- [x] AC-13 (Accessibility): Given the toolbar and the menu bar, then "Export SVG" is found by role and name, can be run with Enter, and reports `disabled` when the diagram is empty.
- [x] AC-14 (Safety): Given a label `a < b & c ]]>`, when exported, then the file parses and the text node reads `a < b & c ]]>`.
- [x] AC-15 (Size): `npm run check:size -w libs/diagram-editor` passes.

## Edge cases and failure modes
- **Drag in progress:** a press on the toolbar ends the drag first, as for every item; the export shows the diagram after the drag.
- **Download blocked by the browser:** the event still reports the SVG text; the editor shows no error of its own.
- **A host already has a menu with id `file`:** the host's menu id must differ from built-in ids, as today (the existing validation reports a clash); the host can hide the built-in File menu and put Export SVG into its own menu.
- **Very large diagram:** the file can be large; no limit is set.
- **Labels with characters outside Latin-1:** written as UTF-8 and kept.

## Open questions
- None.
