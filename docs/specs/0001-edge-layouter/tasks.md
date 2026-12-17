# Tasks 0001 · EdgeLayouter library and LayoutTester application

- **Plan:** [plan.md](plan.md)

Each task is small enough for one focused session, leaves the repo in a working state, and names how it is checked.
Tick a box only once its check passes. `read:` names the sections of `plan.md` the task needs, besides the approach.
`unit <name>` means `npx vitest run <name>`; `e2e <name>` means `npm run e2e -w <workspace> -- <name>`.

**Set-up**
- [x] T1 · Run `/add-language js-ts` (its own session; the user starts it). Extend the reference set-up for `.tsx` with Preact, the `source` condition and `.ts` import endings — covers – — read: "Test tooling", "Architecture impact" — check: the validation of `/add-language` step 10, `pre-commit run --all-files`
- [x] T2 · `/scaffold` `edge-layouter`, `diagram-editor` and `layout-tester`; wire `mayDependOn` and `public`; add the app's components, `architecture.md`, `.env.example` and commands in its `CLAUDE.md`; fill sections 1 and 2 of the root `architecture.md` — covers – — read: "Components and files", "Architecture impact" — check: `tools/monorepo/system-map.sh --check`, `npm run boundaries`
  - From T1: commands and conventions are in `.claude/rules/js-ts.md`. `/scaffold` creates no `package.json`: add one per unit (`@diagram-layout/<name>`, `exports` with `source`), then `npm install` at the root and commit the lockfile.

**Library edge-layouter**
- [x] T3 · [edge-layouter] Types, outlines, `pointOfEnd`, `nearestEnd` for all outlines — covers AC-3, AC-6 (part) — read: "Library interface" — check: unit `outline.test.ts`
- [x] T4 · [edge-layouter] Input check, registry, `layoutEdges` with `keep` and rounding — covers AC-1, AC-7 — read: "Library interface" — check: unit `layout-edges.test.ts`
- [x] T5 · [edge-layouter] Center-to-center: single and parallel edges — covers AC-3, AC-4 — read: "Routing rules" — check: unit `center-to-center.test.ts`
- [x] T6 · [edge-layouter] Center-to-center: contained, overlapping and same shapes — covers AC-5 — read: "Routing rules" — check: unit `center-to-center.test.ts`
- [x] T7 · [edge-layouter] `rerouteEdges` with placed ends, `attachEnds` — covers AC-6 — read: "Library interface", "Routing rules" — check: unit `reroute.test.ts`
- [x] T8 · [edge-layouter] General rules on 500 seeded random diagrams; speed test — covers AC-32, AC-33 (layout) — read: "Routing rules", "Verification map" — check: unit `rules.test.ts`, `speed.test.ts`
- [x] T9 · [edge-layouter] Test diagrams of FR-29, compare test, picture and approve commands; the rule file for layout tests — covers AC-30, AC-31 — read: "Test tooling" — check: unit `layouts.test.ts`, `pictures.test.ts`
- [x] T10 · [edge-layouter] Show the user the pictures of all expected layouts, log the answer, approve — covers AC-31 — read: "Test tooling" — check: entry in the Q&A log; unit `layouts.test.ts`
- [x] T11 · [edge-layouter] Build, README and package check outside the repo — covers AC-8 — read: "Library interface", "Verification map" — check: `npm run check:package -w libs/edge-layouter`

**Library diagram-editor**
- [x] T12 · [diagram-editor] Neutral diagram, parents, "inside a frame"; lay out all; move shapes, frames and grids; growth — covers AC-18, AC-19, AC-21 to AC-23 (logic) — read: "Neutral diagram" — check: unit `model.test.ts`, `lay-out-all.test.ts`, `move.test.ts`
  - From T2: add `@diagram-layout/edge-layouter` (`0.1.0`) to the `dependencies` of `libs/diagram-editor/package.json`; knip rejects it while nothing imports it. The same holds for both libraries in `apps/layout-tester`.
  - From T7: call `attachEnds` from the state at the start of a drag, not from the last step. An edge without bend points becomes a loop while its shapes overlap, and a later call would keep the loop's corners as bend points.
- [x] T13 · [diagram-editor] Resize frames and grids, move ends and labels, session with history — covers AC-23 to AC-26 (logic) — read: "Neutral diagram" — check: unit `resize.test.ts`, `move-end.test.ts`, `move-label.test.ts`, `history.test.ts`
- [x] T14 · [diagram-editor] View: draw shapes, frames, grids, edges, labels; zoom, pan, Fit — covers AC-9, AC-27 (drawing) — read: "Neutral diagram", "Components and files" — check: unit `view.test.tsx`
  - From T12: the types are in `src/model/diagram.ts`. A grid has no data yet for its dots, the grey names of its two classes, or the place of a bar's name; add these fields with their drawing. The places follow from the box of the grid like the bars in `src/edits/grids.ts`; the origin is `gridAreas` (`names`, `axes`) in OLD `layout/grids.ts`.
- [x] T15 · [diagram-editor] Gestures: select, drag, snap, resize, end handles, Escape; Playwright set-up, embed page, `e2e.yml` — covers AC-9, AC-21, AC-24 — read: "Neutral diagram", "Test tooling" — check: unit `gestures.test.tsx`; e2e `embed`
  - From T11: Playwright is a dev dependency of `libs/edge-layouter` (`@playwright/test` 1.66.0; Chromium installed, WebKit not). Run `npm run check:package -w libs/edge-layouter` in `e2e.yml` too; no workflow runs it yet.
  - From T13: a drag previews `edit(diagram at the start of the drag)` and calls `session.edit` once on release; Escape drops the preview. When shapes snap, everything that moves along is no target: export `movedWith` from `src/edits/move-shapes.ts` for that.
- [x] T16 · [diagram-editor] Draw.io writer — covers AC-28 (writing) — read: "Draw.io import and copy" — check: unit `drawio.test.ts`

**App layout-tester**
- [x] T17 · [layout-tester] API contract and server: listing, reading, sandbox, headers, port in use — covers AC-10, AC-34 (server) — read: "Server and safety" — check: unit `sandbox.test.ts`, `server.test.ts`
- [x] T18 · [layout-tester] Shell: start, file browser, toolbar, "▾" menu, messages, embedded editor with a fixed sample — covers AC-2, AC-10, AC-20, AC-27 — read: "Components and files", "Server and safety" — check: unit `algorithm-menu.test.tsx`; e2e `files`, `viewport`
  - From T14 and T15: the README of `diagram-editor` shows how to embed it, and `e2e/` there has a Playwright and Vite set-up to copy (its port is 5187; `e2e.yml` runs every workspace with an `e2e` script). Cmd/Ctrl+Z and Cmd/Ctrl+C are left to the application. `fitView` needs the size of the pane in pixels.
- [x] T19 · [layout-tester] Ontology: layout file versions 1 to 7, lower levels, members, grids, fixtures — covers AC-11, AC-36 — read: "Ontology import" — check: unit `layout-file.test.ts`, `members.test.ts`, `grid.test.ts`
  - From T14: frames and grids get their label lines as `lines` with `textAt: "bottom-left"`. For a grid, fill `classNames` (or `headings`) and `dots` in `GridSizes`. The rows of the old guide are `fillOpacity: 0.75` (not `opacity`), and subclass edges end in `hollow-triangle`.
- [x] T20 · [layout-tester] Ontology: Turtle reader, names, kinds and look; comparison with the exported JSON; missing or broken `.ttl`; connect to opening — covers AC-11, AC-12, AC-36 — read: "Ontology import" — check: unit `ontology-import`; e2e `ontology`
  - From T17 and T18: the server's answer is `OntologyFile` in `src/api-contract/` (`turtle` and `lowerLevels` hold a text or a `problem`); connect it in `readDiagram` of `src/app-shell/open-file.ts`, which rejects every file until then. Return messages as `Message`s. Importers must not import `api-contract` (components.json), so pass them plain texts.
  - End-to-end tests use `e2e/support.ts` (`tester.start({ path: text })`); it fails a test on any console error, also one from the Content-Security-Policy. Run `vite build` again after a change if you call `playwright` directly.
- [x] T21 · [layout-tester] Record what draw.io desktop puts on the clipboard (the user copies once); read text, compressed pages, page list — covers AC-13, AC-14 — read: "Draw.io import and copy", "Risks and mitigations" — check: unit `read-text.test.ts`
  - From T20: `apps/layout-tester/tests/folder.ts` has `readFolder` to read test files; other code may not read paths that are not literal (lint). Run Prettier on `**/*.ts` only, because on a folder it also rewrites JSON test files.
- [x] T22 · [layout-tester] Draw.io shapes, containers, edges, labels, allow-list, loose edges — covers AC-13, AC-15, AC-34 (content) — read: "Draw.io import and copy" — check: unit `drawio-import`
  - From T14: containers, frames and grids are drawn behind the edges, all other shapes in front of them. A plain draw.io rectangle that lies behind others as a background would hide the edges on it; give it the role `container`.
  - From T14: the view puts colours and fonts into the SVG unchecked, so the allow-list of the importer is the only protection against `url(…)`.
  - From T16: the styles that the writer uses are in `libs/diagram-editor/src/drawio/styles.ts`. `dlAuto=source,target` names the automatic ends. A pill is written with `arcSize` = its smaller side. The names and dots of a grid are cells with `connectable=0` and ids `<grid>-columns`, `<grid>-rows`, `<grid>-dot<n>`.
  - From T20: follow `src/ontology-import/`: it returns plain texts as messages, and `open-file.ts` in the shell makes `Message`s of them.
- [x] T23 · [layout-tester] Connect opening, page choice and paste; failures keep the open diagram — covers AC-13 to AC-17 — read: "Draw.io import and copy" — check: e2e `drawio`, `paste`, `open`
  - From T18: the page starts with `src/app-shell/sample.ts` because no file could be opened. Remove it here: without `sample`, `App` opens the file browser at the start. `viewport.spec.ts` then has to open a file. `useTester.open` already keeps the open diagram on failure and ignores an overtaken request.
  - From T20: `readDiagram` in `src/app-shell/open-file.ts` still rejects `drawio` files.
- [x] T24 · [layout-tester] Copy for Draw.io with messages; round trip; draw.io command line — covers AC-28 — read: "Draw.io import and copy" — check: unit `round-trip.test.ts`; e2e `copy`, `drawio-cli`
  - From T16: `toDrawio(diagram, ids?)` returns the XML and both counts. It keeps the positions (FR-27), while the old editor moved the copy to 0,0. A copied frame takes only its selected members along, a grid always its bars. The draw.io command line showed frames, a grid, turned text and arrowheads correctly on 2026-12-17.
  - From T21 to T23: `readPages(text)` and `importPage(await page.model())` of `src/drawio-import/` read a copy back; unit tests need jsdom. `dlAuto` is read there: marked ends keep their exact point and stay automatic. Copied frames, grids and bars come back as containers and plain shapes. The end-to-end tests paste with `paste(page, plain, html)` of `e2e/support.ts`, which never touches the clipboard of the computer.

**Whole flow**
- [x] T25 · [layout-tester] End-to-end: layout button, drag, ends, labels, undo — covers AC-18 to AC-26, AC-35 — read: "Verification map" — check: e2e `layout-button`, `drag`, `ends`, `undo`
  - From T20: `e2e/ontology.spec.ts` opens the sample `acme-b-v2.0` with frames, a grid and placed ends; its `sample` can move to `e2e/support.ts`.
  - From T23: `open(page, name)` and `route(page, edgeId)` are in `e2e/support.ts`; `tests/drawio-import/support.ts` builds draw.io texts from `vertex`, `edge` and `model`.
- [x] T26 · [layout-tester] End-to-end: safety, files unchanged, drag speed — covers AC-29, AC-33, AC-34 — read: "Verification map", "Server and safety" — check: e2e `safety`, `read-only`, `speed`
- [x] T27 · Manual checks with the user: paste from draw.io desktop and back, Safari clipboard, one real ontology beside the old editor; log them — covers AC-11, AC-14, AC-28 — read: "Verification map" — check: entries in the Q&A log
  - From T23: Safari may paste outside of a text field only because `src/app-shell/use-paste.ts` answers `beforepaste`; the tests send the paste event themselves, so check Cmd+V in Safari by hand.
  - From T24: the WebKit tests also replace the clipboard that "Copy for Draw.io" writes to, so check the button in Safari by hand. There is no Cmd/Ctrl+C for it, because the spec names only the button. Headless Chromium has its own clipboard; with `--headed` the copy tests would write to the one of the computer.
- [x] T28 · READMEs, architecture documents at both levels, `/arch-metrics`, status fields — covers – — read: "Architecture impact" — check: `pre-commit run --all-files`

**Follow-up from the review of 2026-12-17**
- [x] T29 · [diagram-editor, edge-layouter] Edges inside a frame: an edge that became a loop because its shapes overlapped is straight again once they are apart, also after a second drag; parallel edges without bend points or placed ends stay side by side — covers AC-22 and the edge case "Dragging shapes until they overlap" — read: "Routing rules", "Neutral diagram" — check: new cases in unit `move.test.ts` (two separate drags) and in e2e `drag`, both seen failing first
  - From the review: `withShapes` in `libs/diagram-editor/src/edits/routes.ts` calls `attachEnds` on the stored points, so loop corners count as bend points in the next drag. Two members of a frame at first joined by `[[100,25],[400,25]]` ended as `[[100,23.67],[520,12.5],[520,37.5],[500,33.93]]`. Real bend points of an opened file must still be kept.
- [x] T30 · Ignore the temporary files of draw.io desktop (`.$*.dtmp`, `.$*.bkp`) in the root `.gitignore`; run `/arch-metrics` again after T29 — covers – — read: – — check: `git status --short -uall` lists no `.$` file; `pre-commit run --all-files`

**Follow-up from the second review of 2026-12-17**
- [x] T31 · [diagram-editor, edge-layouter] "Layout Edges" after two shapes were moved together adds no undo step if the layout is already as computed — covers the edge case "Diagram without edges" (its second sentence), AC-18 — read: "Neutral diagram" — check: new case in unit `lay-out-all.test.ts` (lay out, move both shapes together by many seeded fractional distances, lay out again: the same object comes back), seen failing first; then `/arch-metrics`
  - From the review: `shiftEdge` in `libs/diagram-editor/src/edits/routes.ts` adds `dx` and `dy` without rounding, and `samePoints` compares exactly with the router's values, which are rounded to 0.01 (`258.41999999999996` against `258.42`; 137 of 500 cases). Rounding alone may still differ by 0.01 where a value lies on the border between two steps, so test that too. Ends must stay on the outlines.

**Follow-up from the third review of 2026-12-17**
- [x] T32 · [layout-tester, diagram-editor] Draw.io details: an edge end fixed to a point inside a shape is imported as an automatic end; "Copy for Draw.io" keeps repeated and leading spaces in labels with several lines — covers AC-13, AC-28 and the edge case "Draw.io edge fixed to a point inside a shape" — read: "Draw.io import and copy" — check: new cases in unit `drawio-import.test.ts` and `round-trip.test.ts`, seen failing first; e2e `drawio-cli`; then `/arch-metrics`
  - From the review: `fixedEnd` in `apps/layout-tester/src/drawio-import/edge.ts` falls back to `nearestEnd(point, shape)`, so `exitX=0.5;exitY=0.5` on a 100×50 box at 0,0 starts at (50, 0); draw.io starts it at (100, 25) for a target to the right. Ends marked by `dlAuto` in our own copies must still read back exactly, and points on the outline must stay placed ends.
  - From the review: `textValue` in `libs/diagram-editor/src/drawio/styles.ts` writes several lines as HTML, where spaces collapse: the lines `"  two  spaces"` and `" next"` come back as `"two spaces"` and `"next"`.
