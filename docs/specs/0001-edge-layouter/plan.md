# Plan 0001 · EdgeLayouter library and LayoutTester application

- **Status:** approved
- **Spec:** [spec.md](spec.md)
- **Last updated:** 2026-12-17

## Approach
Three units, all TypeScript: `edge-layouter` (geometry only, no dependencies), `diagram-editor` (Preact component plus pure edit functions, uses `edge-layouter`) and `layout-tester` (local server and browser app, uses both).

The old editor's code is tied to ontologies: shape kinds, edge keys and one design guide decide everything. Draw.io diagrams have none of that. So both inputs are converted on opening into one **neutral diagram** in which every element carries its own look (ADR-1001). The editor never knows where a diagram came from. All routing goes through `edge-layouter`; the old router is not copied.

Code is copied once from OntologyTools commit `9c1f0ad` (the working copy there has unfinished changes) and adapted. "OLD" below means `apps/ontology-diagram-editor/` at that commit. Each adapted file names its origin in its header.

## Alternatives considered
- **Copy the old model and force draw.io into it:** least work at first, but draw.io colours, ellipses and diamonds don't fit its three shape kinds and its guide.
- **React Flow or the draw.io embed as editor:** the idea asks to extract the existing editor, and neither has frames, grids and placed ends as specified.
- **Keep the old straight router beside the new library:** two sources of truth for one line.

## Components and files
| Path | New/changed | Responsibility |
|------|-------------|----------------|
| `libs/edge-layouter/src/` | new | Outlines and placed ends, input check, algorithm registry, center-to-center, re-routing |
| `libs/edge-layouter/tests/layouts/` | new | Test diagrams, expected layouts, compare, picture and approve commands |
| `libs/diagram-editor/src/model/` | new | Neutral diagram types, parents, "inside a frame" |
| `libs/diagram-editor/src/edits/` | from OLD `layout/` | Pure `Diagram → Diagram` edits: move, resize, grow, end, label, lay out all |
| `libs/diagram-editor/src/session/` | from OLD `session/` | Selection and undo history |
| `libs/diagram-editor/src/view/` | from OLD `ui/diagram/` | SVG drawing, gestures, snapping, zoom and pan |
| `libs/diagram-editor/src/drawio/` | from OLD `drawio/` | Neutral diagram → draw.io XML |
| `apps/layout-tester/src/…` | new | Components below |

| App component | Responsibility | May depend on |
|---|---|---|
| `api-contract` | HTTP routes and message types | – |
| `server` | Serves the UI and read-only, sandboxed file access | `api-contract` |
| `ontology-import` | Layout files and Turtle → neutral diagram with messages (from OLD `codec/`, `reader/`, `guide/`) | – |
| `drawio-import` | Draw.io text → pages → neutral diagram with messages | – |
| `app-shell` | Toolbar, file browser, page choice, messages, paste and copy | `api-contract`, `ontology-import`, `drawio-import` |

Not copied from OLD: auto-layout, frame and grid commands, levels, source pane, details panel, saving, orthogonal routing, YAML guide loading.

## Library interface
```ts
type Point = [x: number, y: number];
type Outline = { kind: "rect"; radius: number } | { kind: "pill" | "ellipse" | "diamond" };
interface LayoutShape { id: string; x: number; y: number; w: number; h: number; outline: Outline }
interface PlacedEnd { side: "top" | "right" | "bottom" | "left"; at: number }        // 0..1 along the box side
interface LayoutEdge { id: string; source: string; target: string; points?: Point[]; placed?: { source?: PlacedEnd; target?: PlacedEnd } }
interface LayoutInput { shapes: readonly LayoutShape[]; edges: readonly LayoutEdge[] }
interface LayoutOptions { algorithm: string; parallelGap?: number; keep?: readonly string[] }
type Routes = Record<string, Point[]>;

listAlgorithms(): { id: string; name: string }[];   registerAlgorithm(a: Algorithm): () => void;   // returns "remove it again" (ADR-1002)
layoutEdges(input, options): Routes;                // all edges; placed ends are ignored
rerouteEdges(input, shapeIds, options): Routes;     // edges of these shapes; placed ends are kept
attachEnds(input, edgeId): Point[];                 // keeps bend points, refits both ends (FR-21)
pointOfEnd(end, shape): Point;  nearestEnd(point, shape): PlacedEnd;
class LayoutInputError extends Error { elementId: string }
```
- An algorithm is `{ id, name, route(context) }`. The library does the checks, `keep` and placed ends around it, so a new algorithm only computes routes (ADR-1002).
- A `keep` edge without `points` is an input error.
- A placed end is measured on the box and moved towards the centre of the arc (or of the shape, for a diamond) onto the outline, as in OLD `layout/outline.ts`.
- Results are rounded to 0.01, so stored layouts are the same on every machine.

## Routing rules
- **Centre line:** intersect the line through both centres with both outlines. Parallel edges are ordered by id and shifted sideways by `(i − (n−1)/2) · gap`. The sideways direction is fixed for the pair, whatever an edge's direction. The gap shrinks to what both outlines allow, less a small margin.
- **One box inside the other:** from the inner outline, away from the outer centre, to the outer outline. Same centre: upwards. Shorter than 10 units: a loop.
- **Overlapping, touching or same shape:** a loop of three segments to the right of both shapes; each further loop lies one gap further out.
- **Kept ends:** an automatic end aims from its centre at the placed end or, in `attachEnds`, at the nearest bend point. Without bend points `attachEnds` routes the edge like a single center-to-center edge, or like a re-routed one if an end is placed.
- **Placed end, shapes not apart:** still the straight line (Q23). For an edge from a shape to itself, or a line shorter than 10 units, a loop: out from the placed end, around the box of both shapes on the shorter way, and in again; an automatic end lies on the same side.
- Containment is decided by geometry, so the library needs no notion of frames.

## Neutral diagram
`Diagram { shapes, edges }`, arrays in drawing order, immutable.
- **Shape:** the `LayoutShape` fields, `parent?`, `role` (`shape | frame | grid | bar | heading | container`), `look` (fill, opacity, stroke, dash), `lines` (text, font, colour), text position, `turned?`.
- **Edge:** the `LayoutEdge` fields with `points` required, `look` (colour, width, dash, both arrowheads), `label?` with text, font, offset from the middle; `hasRoutedCorners?` marks corners that the router made.
- **Frames and grids** also carry the numbers that editing needs (padding, label band, smallest size; for a grid bars, crossings and strip sizes). The importer measures text once; `arrangeGrid` then only spreads the bars (OLD `layout/grids.ts`).
- An edge is **inside a frame** if source and target share an ancestor with role `frame` or `grid`. Role `container` never counts (Q13).
- Edits call `rerouteEdges`, `attachEnds` or a plain shift, per edge, as FR-20 to FR-22 say. Inside a frame, edges with neither bend points nor placed ends are spread with their parallel edges (Q27), and the corners of a loop that the router made never count as bend points in a later edit. After a move, frames with role `frame` or `grid` grow (Q20). Dragging a bar or heading moves its grid.
- An edit that changes nothing returns the same object, and the history then adds no step. A computed route counts as the same if no coordinate differs by more than one rounding step (0.01).
- `<DiagramEditor>` takes the diagram, selection, viewport and callbacks. `createSession()` holds the state, so an application can embed the editor with a few lines.

## Ontology import
- The server returns the layout file, the `.ttl` and the lower-level files in one answer; a missing one is reported, not an error.
- Versions 1 to 7; `lineShape` and `autoLayout2` are ignored. Only elements of the opened file are shown. Source and target come from the edge key.
- **Members (FR-33):** the union of `members` of the levels up to the opened one; on a conflict the lower level wins. The old settling code (`frame-choices.ts`, `claims.ts`) isn't needed.
- **Grid:** the stored `bars`, split by the `type` links of the `.ttl`, ordered by `order`, then by closed list and file order, as in OLD `model/grids.ts`. Without a usable `.ttl` all bars are drawn as rows, without dots, and the message says so.
- **Look:** the old guide `variant-b.yaml` as a typed constant.
- **Proof of equality:** names, kinds, colours and positions of the sample files are exported once with the OLD code and stored as JSON under the app's tests. Fixtures come from committed OntologyTools history. Version 1 and 7 files are written by hand unless committed ones exist.

## Draw.io import and copy
- **Accepted text:** `mxfile` or bare `mxGraphModel`, raw or URL-encoded, also inside clipboard HTML. Compressed pages are unpacked with the browser's `DecompressionStream`, with a size limit of 50 MB.
- XML and HTML labels are parsed with `DOMParser`, which runs and loads nothing. Labels become plain text lines. Colours and fonts must match an allow-list, otherwise the default is used.
- Geometry of children is relative to their container; hidden cells are skipped; layers are ignored. `exitX/exitY` and `entryX/entryY` on the outline become placed ends; a point inside the shape gives an automatic end (Q29).
- **Copy:** OLD `drawio/convert.ts` on the neutral diagram, written as `text/plain`. Placed ends get `exit*/entry*`. Automatic ends get them too, so draw.io doesn't move the line; a style key `dlAuto=source,target` marks them, so that pasting back keeps them automatic.

## Server and safety
From OLD `server/` without writing and watching. Binds to `127.0.0.1`, checks the `Host` header, resolves real paths, allows only `GET`, and serves only listed file types. Content-Security-Policy `default-src 'self'` (plus inline styles) blocks external loads. Port in use: exit with a message.

## Test tooling
- **Layouts:** `tests/layouts/diagrams/*.json` with `expected/<algorithm>/*.json`. `npm run pictures -w libs/edge-layouter` writes a git-ignored HTML page, old beside new. `npm run approve -w libs/edge-layouter -- <diagram>` is the only writer of `expected/`; Claude runs it only after the user's approval, logged in the Q&A log (ADR-1003).
- **End-to-end:** Playwright in Chromium and WebKit. Each workspace has an `e2e` script; the root script `npm run e2e` runs them all in a new `.github/workflows/e2e.yml`. Draw.io desktop checks use its command line and are skipped where it isn't installed.
- **Gate:** the JS/TS reference set-up must also cover `.tsx` (tests, coverage, knip, jscpd), the `source` export condition and `.ts` import endings.

## Architecture impact
- **System level:** add the two libraries and the app with `/scaffold`. `mayDependOn`: `diagram-editor` → `edge-layouter`; `layout-tester` → both. Public entry points: each library's `src/index.ts`. No datasets, contracts or base variables.
- **App level:** the five components above in the app's `components.json` and `architecture.md`.
- **New dependencies between components:** as in the app table; acyclic.
- **ADRs:** [1000](../../architecture/adr/1000-two-libraries-and-one-app-for-edge-layout.md) units, [1001](../../architecture/adr/1001-neutral-diagram-model-with-resolved-looks.md) neutral diagram, [1002](../../architecture/adr/1002-edge-layouter-as-plain-data-functions-with-a-registry.md) library interface and package, [1003](../../architecture/adr/1003-expected-layouts-change-only-through-an-approve-command.md) expected layouts. `/add-language` adds its own. The review added [1005](../../architecture/adr/1005-run-end-to-end-tests-in-one-separate-workflow.md), the end-to-end workflow.
- **App environment variables:** `LAYOUT_TESTER_PORT` (5179), `LAYOUT_TESTER_ROOT` (current folder), `LAYOUT_TESTER_OPEN_BROWSER` (true).
- **New languages:** `/add-language js-ts` is T1.
- **Runtime packages:** `preact`, `n3`. Build and test: `vite`, `@playwright/test`, `@testing-library/preact`, `jsdom`.

## Verification map
"unit" = Vitest next to the code; "e2e" = `npm run e2e`, both browsers.

| Acceptance criterion | How it is verified |
|---|---|
| AC-1, AC-7 | unit `layout-edges.test.ts` |
| AC-2 | unit `algorithm-menu.test.tsx`: registers a second algorithm, renders the app |
| AC-3, AC-4, AC-5 | unit `center-to-center.test.ts`, one case per outline and special case |
| AC-6 | unit `reroute.test.ts` |
| AC-8 | `npm run check:package -w libs/edge-layouter` (pack, install in a temp folder, type-check, Node and browser); boundary hook |
| AC-9 | e2e `libs/diagram-editor/e2e/embed.spec.ts` |
| AC-10 | unit `sandbox.test.ts`; e2e `files.spec.ts` |
| AC-11, AC-12, AC-36 | unit `ontology-import/*.test.ts` against the exported JSON; e2e `ontology.spec.ts` |
| AC-13, AC-15 | unit `drawio-import/*.test.ts`; e2e `drawio.spec.ts` (page choice, message) |
| AC-14 | e2e `paste.spec.ts` with recorded clipboard content; manual paste from draw.io desktop |
| AC-16, AC-17 | e2e `open.spec.ts` |
| AC-18, AC-19, AC-20 | unit `lay-out-all.test.ts`; e2e `layout-button.spec.ts` |
| AC-21, AC-22, AC-23 | unit `move.test.ts`, `resize.test.ts`; e2e `drag.spec.ts` (state before the drop) |
| AC-24, AC-25 | unit `move-end.test.ts`, `move-label.test.ts`; e2e `ends.spec.ts` |
| AC-26 | unit `history.test.ts`; e2e `undo.spec.ts` |
| AC-27 | e2e `viewport.spec.ts` |
| AC-28 | unit `round-trip.test.ts`; e2e `copy.spec.ts`; `drawio-cli.spec.ts` (local) |
| AC-29 | e2e `read-only.spec.ts`: hashes of the folder before and after |
| AC-30, AC-32 | unit `layouts.test.ts` (also with one route moved by 5 units), `rules.test.ts` (500 seeded diagrams) |
| AC-31 | unit `pictures.test.ts`; manual approval in the Q&A log |
| AC-33 | unit `speed.test.ts` (layout); e2e `speed.spec.ts` (drag), local limits; CI uses four times the limit |
| AC-34 | e2e `safety.spec.ts`; unit `server.test.ts` (bound address, `Host`) |
| AC-35 | the e2e suite in both projects |

## Risks and mitigations
- The new gate is stricter than the one the old code was written for → adapt while copying, file by file, tests first; no rule is relaxed without an ADR.
- Text widths decide grid bars and differ per browser → unit tests use a fixed measurer; e2e compares within 1 unit.
- Draw.io desktop may put another format on the clipboard than expected → T21 starts by recording real clipboard content.
- Playwright can read the clipboard only in Chromium (OLD skipped these tests in WebKit) → in WebKit the test replaces `clipboard.writeText` and sends a paste event; Safari itself is checked once by hand.

## Out of scope for this plan
- The spec's non-goals; a design guide chosen by the user; copying the ontology IRIs to draw.io, which the old editor did.
