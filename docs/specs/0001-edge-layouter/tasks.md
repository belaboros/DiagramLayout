# Tasks 0001 · EdgeLayouter library and LayoutTester application

- **Plan:** [plan.md](plan.md)

Each task is small enough for one focused session, leaves the repo in a working state, and names how it is checked.
Tick a box only once its check passes. `read:` names the sections of `plan.md` the task needs, besides the approach.
`unit <name>` means `npx vitest run <name>`; `e2e <name>` means `npm run e2e -w <workspace> -- <name>`.

**Set-up**
- [x] T1 · Run `/add-language js-ts` (its own session; the user starts it). Extend the reference set-up for `.tsx` with Preact, the `source` condition and `.ts` import endings — covers – — read: "Test tooling", "Architecture impact" — check: the validation of `/add-language` step 10, `pre-commit run --all-files`
- [ ] T2 · `/scaffold` `edge-layouter`, `diagram-editor` and `layout-tester`; wire `mayDependOn` and `public`; add the app's components, `architecture.md`, `.env.example` and commands in its `CLAUDE.md`; fill sections 1 and 2 of the root `architecture.md` — covers – — read: "Components and files", "Architecture impact" — check: `tools/monorepo/system-map.sh --check`, `npm run boundaries`
  - From T1: commands and conventions are in `.claude/rules/js-ts.md`. `/scaffold` creates no `package.json`: add one per unit (`@diagram-layout/<name>`, `exports` with `source`), then `npm install` at the root and commit the lockfile.

**Library edge-layouter**
- [ ] T3 · [edge-layouter] Types, outlines, `pointOfEnd`, `nearestEnd` for all outlines — covers AC-3, AC-6 (part) — read: "Library interface" — check: unit `outline.test.ts`
- [ ] T4 · [edge-layouter] Input check, registry, `layoutEdges` with `keep` and rounding — covers AC-1, AC-7 — read: "Library interface" — check: unit `layout-edges.test.ts`
- [ ] T5 · [edge-layouter] Center-to-center: single and parallel edges — covers AC-3, AC-4 — read: "Routing rules" — check: unit `center-to-center.test.ts`
- [ ] T6 · [edge-layouter] Center-to-center: contained, overlapping and same shapes — covers AC-5 — read: "Routing rules" — check: unit `center-to-center.test.ts`
- [ ] T7 · [edge-layouter] `rerouteEdges` with placed ends, `attachEnds` — covers AC-6 — read: "Library interface", "Routing rules" — check: unit `reroute.test.ts`
- [ ] T8 · [edge-layouter] General rules on 500 seeded random diagrams; speed test — covers AC-32, AC-33 (layout) — read: "Routing rules", "Verification map" — check: unit `rules.test.ts`, `speed.test.ts`
- [ ] T9 · [edge-layouter] Test diagrams of FR-29, compare test, picture and approve commands; the rule file for layout tests — covers AC-30, AC-31 — read: "Test tooling" — check: unit `layouts.test.ts`, `pictures.test.ts`
- [ ] T10 · [edge-layouter] Show the user the pictures of all expected layouts, log the answer, approve — covers AC-31 — read: "Test tooling" — check: entry in the Q&A log; unit `layouts.test.ts`
- [ ] T11 · [edge-layouter] Build, README and package check outside the repo — covers AC-8 — read: "Library interface", "Verification map" — check: `npm run check:package -w libs/edge-layouter`

**Library diagram-editor**
- [ ] T12 · [diagram-editor] Neutral diagram, parents, "inside a frame"; lay out all; move shapes, frames and grids; growth — covers AC-18, AC-19, AC-21 to AC-23 (logic) — read: "Neutral diagram" — check: unit `model.test.ts`, `lay-out-all.test.ts`, `move.test.ts`
- [ ] T13 · [diagram-editor] Resize frames and grids, move ends and labels, session with history — covers AC-23 to AC-26 (logic) — read: "Neutral diagram" — check: unit `resize.test.ts`, `move-end.test.ts`, `move-label.test.ts`, `history.test.ts`
- [ ] T14 · [diagram-editor] View: draw shapes, frames, grids, edges, labels; zoom, pan, Fit — covers AC-9, AC-27 (drawing) — read: "Neutral diagram", "Components and files" — check: unit `view.test.tsx`
- [ ] T15 · [diagram-editor] Gestures: select, drag, snap, resize, end handles, Escape; Playwright set-up, embed page, `e2e.yml` — covers AC-9, AC-21, AC-24 — read: "Neutral diagram", "Test tooling" — check: unit `gestures.test.tsx`; e2e `embed`
- [ ] T16 · [diagram-editor] Draw.io writer — covers AC-28 (writing) — read: "Draw.io import and copy" — check: unit `drawio.test.ts`

**App layout-tester**
- [ ] T17 · [layout-tester] API contract and server: listing, reading, sandbox, headers, port in use — covers AC-10, AC-34 (server) — read: "Server and safety" — check: unit `sandbox.test.ts`, `server.test.ts`
- [ ] T18 · [layout-tester] Shell: start, file browser, toolbar, "▾" menu, messages, embedded editor with a fixed sample — covers AC-2, AC-10, AC-20, AC-27 — read: "Components and files", "Server and safety" — check: unit `algorithm-menu.test.tsx`; e2e `files`, `viewport`
- [ ] T19 · [layout-tester] Ontology: layout file versions 1 to 7, lower levels, members, grids, fixtures — covers AC-11, AC-36 — read: "Ontology import" — check: unit `layout-file.test.ts`, `members.test.ts`, `grid.test.ts`
- [ ] T20 · [layout-tester] Ontology: Turtle reader, names, kinds and look; comparison with the exported JSON; missing or broken `.ttl`; connect to opening — covers AC-11, AC-12, AC-36 — read: "Ontology import" — check: unit `ontology-import`; e2e `ontology`
- [ ] T21 · [layout-tester] Record what draw.io desktop puts on the clipboard (the user copies once); read text, compressed pages, page list — covers AC-13, AC-14 — read: "Draw.io import and copy", "Risks and mitigations" — check: unit `read-text.test.ts`
- [ ] T22 · [layout-tester] Draw.io shapes, containers, edges, labels, allow-list, loose edges — covers AC-13, AC-15, AC-34 (content) — read: "Draw.io import and copy" — check: unit `drawio-import`
- [ ] T23 · [layout-tester] Connect opening, page choice and paste; failures keep the open diagram — covers AC-13 to AC-17 — read: "Draw.io import and copy" — check: e2e `drawio`, `paste`, `open`
- [ ] T24 · [layout-tester] Copy for Draw.io with messages; round trip; draw.io command line — covers AC-28 — read: "Draw.io import and copy" — check: unit `round-trip.test.ts`; e2e `copy`, `drawio-cli`

**Whole flow**
- [ ] T25 · [layout-tester] End-to-end: layout button, drag, ends, labels, undo — covers AC-18 to AC-26, AC-35 — read: "Verification map" — check: e2e `layout-button`, `drag`, `ends`, `undo`
- [ ] T26 · [layout-tester] End-to-end: safety, files unchanged, drag speed — covers AC-29, AC-33, AC-34 — read: "Verification map", "Server and safety" — check: e2e `safety`, `read-only`, `speed`
- [ ] T27 · Manual checks with the user: paste from draw.io desktop and back, Safari clipboard, one real ontology beside the old editor; log them — covers AC-11, AC-14, AC-28 — read: "Verification map" — check: entries in the Q&A log
- [ ] T28 · READMEs, architecture documents at both levels, `/arch-metrics`, status fields — covers – — read: "Architecture impact" — check: `pre-commit run --all-files`
