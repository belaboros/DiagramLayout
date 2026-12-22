# Plan 0006 · Export SVG toolbar button / menu item

- **Status:** approved
- **Spec:** [spec.md](spec.md)
- **Last updated:** 2026-12-21

## Approach
A DOM-free writer `toSvg(diagram)` in a new folder `libs/diagram-editor/src/svg/`, next to `drawio/to-drawio.ts`, writes the whole diagram as SVG text ([ADR-1012](../../architecture/adr/1012-write-the-svg-export-from-the-diagram-model.md)). It draws exactly what `view/content.tsx` draws minus the editor's marks, because both take their geometry and attributes from the same pure functions: `view/look.ts` (attributes), `view/arrowheads.ts` (markers), `model/drawing-order.ts`, `edits/grids.ts` / `model/measures.ts` (grid names and dots), `edits/labels.ts` (label position), and a new `view/drawn.ts` that receives the geometry now inside `outline.tsx`, `text.tsx` and `edge.tsx`. A test renders the canvas in jsdom and compares it with the export element by element.

The built-in command `export-svg` runs in the controller like `copy`: it calls `toSvg`, names the file from the new option `svgFileName`, starts a Blob download, and returns `{ ok: true, svg: { text, fileName } }`, which `tell` puts into the `command` event. The item, its toolbar place and the new File menu are data in `items/built-ins.ts`; its disabled state comes from a new `hasShapes` in `ItemState`.

layout-tester computes the file name from the open path and page (a new pure function in `app-shell`) and passes it with `setOptions` where it already sets the title; `commandMessages` returns `undefined` for `export-svg`, so no message appears.

## Alternatives considered
- **Clone the live canvas `<svg>`** (OntologyTools' `export.ts`): needs the mounted element in the DOM-free controller (ADR-1009) and stripping of every editor mark and `var(--de-…)` by class name. Rejected (ADR-1012).
- **Render the Preact views into a detached `<svg>`**: the controller would import Preact and need a DOM. Rejected (ADR-1012).
- **SVG text in `detail`**: widening `CopyDetail` breaks TypeScript hosts (layout-tester's `copy.ts` would not compile). A new optional `svg` field instead (ADR-1012).
- **Writer without shared helpers** (copy the view code): faster to write, but the export would drift from the canvas. Rejected.

## Components and files
All paths under `libs/diagram-editor/` unless they start with `apps/`.

| Path | New/changed | Responsibility |
|------|-------------|----------------|
| `src/view/drawn.ts` | new | Pure geometry of what the canvas draws: outline of a shape as tag + attributes, line positions of a text block (and the turn of turned text), path data of a route |
| `src/view/outline.tsx`, `text.tsx`, `edge.tsx` | changed | Take their geometry from `drawn.ts`; no change in what they render |
| `src/xml/write-xml.ts` | moved from `src/drawio/xml.ts` | XML writer; gains optional `text` content (escaped like attributes). `drawio/*` imports it from here |
| `src/svg/to-svg.ts` | new | `toSvg(diagram): string`: XML declaration, root `<svg>` with `xmlns`, `viewBox` = `contentBounds` + 20, `width`/`height`; `<defs>` with markers (fixed id prefix `diagram-export`); shapes, grid details and edges in canvas order; labels with their halo |
| `src/svg/file-name.ts` | new | `svgFileName(option)`: `diagram.svg` when absent or blank; appends `.svg` unless it ends in `.svg` (any case) |
| `src/controller/download.ts` | new | Saves text as a file through a Blob URL and a hidden link (adapted from OntologyTools `downloadSvg`, origin noted); does nothing without `document` |
| `src/controller/commands.ts` | changed | `export-svg` command; `Outcome` gains `svg?` |
| `src/controller/events.ts` | changed | `SvgFile { text; fileName }`; `command` event gains `svg?: SvgFile` |
| `src/controller/create-editor.ts` | changed | `EditorOptions.svgFileName`; `hasShapes` in the item state |
| `src/items/built-ins.ts` | changed | Item `export-svg` (button, "Export SVG"); `TOOLBAR_ORDER` ends `…, "copy", "export-svg"`; `BUILT_IN_MENUS` starts with `{ id: "file", label: "File", entries: ["export-svg"] }`; not in `CONTEXT_ENTRIES` |
| `src/items/resolve.ts` | changed | `ItemState.hasShapes`; `builtInDisabled("export-svg")` is `!hasShapes` |
| `src/index.ts` | changed | Exports `toSvg` and type `SvgFile` |
| `README.md` | changed | Option `svgFileName`, item row, File menu, toolbar order, `svg` field of `command`, "ids `file` and `export-svg` are taken" |
| `e2e/page/mount.ts`, `tests/resolve.test.ts` | changed | Their host menu `file` now clashes: drop it, the host items with `menu: "file"` go into the built-in File menu after Export SVG |
| `apps/layout-tester/src/app-shell/export-name.ts` | new | File name of the export from the opened path and page (FR-11) |
| `apps/layout-tester/src/app-shell/use-tester.ts` | changed | Passes `svgFileName` at start (`diagram.svg`) and in `show` |

## Data and interfaces
- **Option:** `svgFileName?: string` in `EditorOptions` (also `setOptions`).
- **Event:** `command: { id; ok; detail?: CopyDetail; svg?: SvgFile }`; `svg` only for `export-svg`, with the exact text and file name of the download.
- **Function:** `toSvg(diagram: Diagram): string` is public, so a host can export without the item. Pure: diagram in, text out (FR-10).
- **Ids:** built-in item `export-svg`, built-in menu `file` (validation already refuses host ids that clash).
- **Tester name** (`export-name.ts`): last path segment, minus its last extension; `-<page>` when a page was chosen; `/ \ : * ? " < > |` and control characters → `-`; an empty base, the sample, no file, and a pasted text → `diagram.svg`. Pasting is not named in FR-11; it counts as "no file opened".

## Architecture impact
- **System level:** no apps, libraries or datasets added; no new `reads` / `writes` / `mayDependOn` edges; no contract changes; no base environment variables. `components.json` unchanged, so `tools/monorepo/system-map.sh` only confirms.
- **App level (layout-tester):** the new file belongs to `app-shell`; no component or dependency added. `components.json` and `architecture.md` stay as they are.
- **Library internals:** new folders `svg/` (imports `model/`, `view/` pure `.ts` files, `xml/`) and `xml/` (imports nothing); `controller/` imports `svg/`. No `.tsx` and no Preact is imported by `svg/` or `controller/` (ADR-1009); `npm run boundaries` catches cycles, the rest is checked by `grep -rn "preact\|\.tsx" src/svg src/controller` in the last library task.
- **ADRs:** [ADR-1012](../../architecture/adr/1012-write-the-svg-export-from-the-diagram-model.md) (root).
- **App environment variables:** none. **New languages:** none.
- **Release notes** (next minor, `docs/releasing.md`): name the ids `file` and `export-svg` as taken.

## Verification map
Unit tests run with `npx vitest run <name>`; e2e with `npm run e2e -w <workspace> -- export`.

| Acceptance criterion | How it is verified (test name / command) |
|----------------------|------------------------------------------|
| AC-1 | `tests/resolve.test.ts`: toolbar ids end `copy, export-svg`; menu-bar menus start `file` holding `export-svg`; no context menu has it; `hide: ["export-svg"]` / `["file"]` remove it. `libs/diagram-editor/e2e/export.spec.ts` "the item is after Copy and in the File menu" |
| AC-2 | `tests/resolve.test.ts` "export-svg is disabled without shapes"; `tests/controller-commands.test.ts`: `run("export-svg")` is false on an empty diagram, true after `open` with one shape |
| AC-3 | `tests/to-svg.test.ts` "draws what the canvas draws" (jsdom): renders `DiagramEditor` with a selection on a diagram with shapes of each outline, a frame, a grid, labelled edges with arrowheads; for every `data-id` compares the fill, stroke, stroke width, dash and font attributes, the label texts and marker paths with the export |
| AC-4 | `tests/to-svg.test.ts` "has no editor marks": no `pattern`, `.background`, `.selection-outline`, `.edge-band`, handle, guide or rubber band, and no `var(--de-` in the text |
| AC-5 | `tests/to-svg.test.ts` "is framed by the content": `viewBox` = `contentBounds` ± 20, `width`/`height` equal its size, no `transform` on the root or a viewport group; `tests/controller-commands.test.ts`: same text at zoom 0.5 and panned |
| AC-6 | `tests/to-svg.test.ts` "is a standalone file": starts with the XML declaration, `DOMParser` `image/svg+xml` gives no `parsererror`, one `xmlns` in the SVG namespace, no `<link>`, every `href`/`url(#…)` names an id of the file |
| AC-7 | `tests/controller-commands.test.ts` with stubbed `URL.createObjectURL`: one link click, Blob type `image/svg+xml`, names `diagram.svg`, `report.svg` for `"report"` and `"report.svg"`; `e2e/export.spec.ts` (Chromium and WebKit): `page.waitForEvent("download")`, `suggestedFilename()`, the file parses in the page and holds every label |
| AC-8 | `tests/controller-commands.test.ts` "tells the SVG": event `id`, `ok: true`, `svg.text` and `svg.fileName` equal what went to the download |
| AC-9 | `tests/controller-commands.test.ts` "changes nothing": zoom, select, move a shape, export; diagram, selection and viewport are the same objects; `run("undo")` undoes the move |
| AC-10 | `apps/layout-tester/tests/app-shell/export-name.test.ts`: `tree.drawio`, `tree.drawio` + `Page-2`, page `a/b:c`, `dir/tree.drawio`, sample/none/paste; `apps/layout-tester/e2e/export.spec.ts`: opening `tree.drawio` and page `Page-2` of a two-page file downloads `tree.svg` and `tree-Page-2.svg` |
| AC-11 | `apps/layout-tester/e2e/export.spec.ts`: the messages area is unchanged after the download; `tests/app-shell/app.test.tsx`: `commandMessages` gives `undefined` for `export-svg` |
| AC-12 | `libs/diagram-editor/e2e/export.spec.ts` "500 shapes and 800 edges in under a second" (Chromium only): `mount.html?big` generates the diagram; the time from `run("export-svg")` to the `command` event is measured in the page |
| AC-13 | `libs/diagram-editor/e2e/export.spec.ts`: `getByRole("button", { name: "Export SVG" })` and, in `?chrome=menubar`, `getByRole("menuitem", …)` in File; Enter starts a download; after `open` of an empty diagram it is `toBeDisabled()` |
| AC-14 | `tests/to-svg.test.ts` "keeps markup as text": label `a < b & c ]]>` parses and its text node reads the same |
| AC-15 | `npm run check:size -w libs/diagram-editor` |

Also: `tests/readme.test.ts` (README lists the option, item, menu and event field), `npm run boundaries`, `pre-commit run --all-files`.

## Risks and mitigations
- **The export drifts from the canvas** when a view changes → shared helpers in `drawn.ts` and the AC-3 comparison test.
- **The refactor of the views changes the canvas** → it is done first, alone, with the existing view and e2e tests green before the writer is added.
- **Viewers without `dominant-baseline` or `paint-order`** (some older tools) place text a little differently → accepted; the export uses the canvas' attributes, as FR-3 asks.
- **WebKit downloads from a Blob link in Playwright** → the e2e runs in both projects; if WebKit cannot save Blob downloads, the test reads the text from the event there and says so in a comment.
- **Hosts using the id `file`** → existing clash error; README and release notes say how to put items into the built-in File menu.

## Out of scope for this plan
- Exporting the selection, PNG/PDF, export options, a shortcut, embedded fonts (spec non-goals).
- Changing OntologyTools to use `toSvg`.
