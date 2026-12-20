# Orthogonal edge routing on a real diagram: samples

- **Date:** 2026-12-18
- **For:** choosing which orthogonal algorithm to add to "Layout Edges" (see the [report](../../../reports/orthogonal-edge-routing.md))
- **Diagram:** the level-4 layout of `ontology-acme-analytical-platform-b-v2.0` from OntologyTools, read with the tester's own ontology import. The same ontology is a committed test fixture (`apps/layout-tester/tests/ontology-import/fixtures/acme-b-v2.0`). It has 42 shapes (5 frames, 1 grid with 9 bars and 2 headings, 25 plain shapes) and 38 edges; 22 edges end on a frame, the grid or a bar.
- **Interactive version:** [gallery.html](../gallery.html) shows the same pictures with side-by-side comparison and a sortable metrics table. Open it from a local clone; GitHub shows only its source. It is a copy of the private Claude artifact "Orthogonal edge routing samples" (version of 2026-12-18).

## How to read the pictures

The nodes stay where the file puts them; only the edges change. Every picture has the same nodes, and the chips at the top show the fitness metrics of the report (M1, M2, M5, M6, M7):

| Chip | Metric | Better |
|---|---|---|
| edge crosses node | edges that run through a shape they don't attach to (frames, the grid and headings count; bars don't, because they overlap each other inside the grid) | 0 |
| crossings | points where two edges cross | low |
| bends | bend points, summed over all edges | low |
| length | total length of all routes, px | low |
| overlapping length | px where two edges run on the same line (ambiguous: you can't tell them apart) | 0 |
| time | one run in Node on a laptop, ms | low |

Red circles mark crossings and red dashes mark runs through a node. Edge labels are not drawn. Every edge is routed again, including edges inside a frame, which the tester's "Layout Edges" keeps as they are.

**Real implementation or sketch?** Samples 01, 18, 19 and 20 come from real code: this repo's `edge-layouter` and the libraries libavoid-js 0.5 and @msagl/core 1.1. The others are short sketches written for this comparison, to show what each approach gives. They don't reproduce a product exactly; the nudging step in particular is a simplified version of libavoid's.

## Summary

| # | Sample | Group | Nodes crossed | Crossings | Bends | Length | Overlap px | ms |
|---|---|---|---|---|---|---|---|---|
| 00 | [As stored in the L4 file](#00) | Reference | 8 | 28 | 36 | 19890 | 4266 | — |
| 01 | [Center-to-center (today's Layout Edges)](#01) | Reference | 6 | 19 | 0 | 15363 | 0 | 2 |
| 02 | [Pattern, fixed direction left→right](#02) | Patterns | 10 | 24 | 72 | 22002 | 9884 | 6 |
| 03 | [Pattern, fixed direction top→bottom](#03) | Patterns | 14 | 31 | 72 | 23152 | 10647 | 5 |
| 04 | [Pattern, free sides (fewest bends)](#04) | Patterns | 19 | 15 | 43 | 20146 | 10421 | 3 |
| 05 | [Pattern, free sides, ports spread and ordered](#05) | Patterns | 18 | 15 | 43 | 20065 | 1913 | 17 |
| 06 | [Pattern, side pair chosen by score](#06) | Patterns | **0** | 28 | 61 | 21014 | 493 | 42 |
| 07 | [Grid A\* (JointJS manhattan style)](#07) | Grid search | 8 | 25 | 84 | 19729 | 9331 | 41 |
| 08 | [Grid A\*, no loop limit](#08) | Grid search | **0** | 38 | 94 | 19835 | 8278 | 33 |
| 09 | [Grid A\* octilinear (JointJS metro style)](#09) | Grid search | **0** | 50 | 111 | 17005 | 3034 | 109 |
| 10 | [Ruler grid + Dijkstra (jose-mdz style)](#10) | Visibility graph | **0** | 33 | 72 | 19763 | 7465 | 59 |
| 11 | [Visibility graph + A\*, no nudging](#11) | Visibility graph | **0** | 30 | 72 | 19763 | 8477 | 13 |
| 12 | [Visibility graph + A\* + ordering + nudging](#12) | Visibility graph | **0** | 35 | 72 | 19447 | 636 | 23 |
| 13 | [Cost preset: shortest first](#13) | Cost presets | **0** | 35 | 73 | 19428 | 636 | 19 |
| 14 | [Cost preset: fewest bends](#14) | Cost presets | **0** | 21 | **47** | 21222 | **0** | 19 |
| 15 | [Avoiding nodes, fixed direction top→bottom](#15) | Side choice | **0** | 44 | 78 | 23586 | 805 | 39 |
| 16 | [Multi-pass: rip up and reroute crossings](#16) | Multi-pass | **0** | 21 | 76 | 19664 | 596 | 573 |
| 17 | [Bundled trunks (tree style)](#17) | Bundling | **0** | 24 | 73 | 19815 | **0** | 49 |
| 18 | [libavoid-js](#18) | Real library | 1 | 27 | 53 | 21248 | **0** | 20 |
| 19 | [libavoid-js with crossing penalty](#19) | Real library | 1 | **18** | 58 | 21603 | **0** | 64 |
| 20 | [MSAGL rectilinear router](#20) | Real library | **0** | **18** | 69 | 21293 | **0** | 267 |
| 21 | [Drawing: rounded corners + line jumps](#21) | Drawing | same as 16 | | | | | |

What the numbers say for this diagram:

- **Patterns that ignore nodes (02–05) are not usable here.** 10–19 edges run through nodes, and without spreading many edges share a line (about 10,000 px of overlap). They are fast and draw.io-like, but here they could only serve as a fallback or for live dragging.
- **Trying all 16 side pairs and scoring them (06) already avoids every node**, with no path search, in 42 ms. It is the cheapest option that gives a clean result, but there is no clearance around nodes and it has many crossings (28).
- **The searching routers (08–17) never cross a node.** What sets them apart is crossings, bends and overlap. Without nudging (07, 08, 10, 11) edges share lines: 3,000–9,000 px of overlap.
- **Nudging removes the overlap but brings hidden crossings into view** (11 → 12: 30 → 35). Two edges that share a line and swap sides inside it cross there, and that only shows once they are pulled apart. Ordering the shared segments well (figure 8 of the report) is what keeps this number down.
- **A high bend cost was the best single setting** (14): fewest bends (47) and 21 crossings, at the price of about 9 % more length.
- **Rip-up and reroute (16) cut crossings from 35 to 21**, but took 573 ms against 23 ms for a single pass.
- **The real libraries give the fewest crossings:** 18 for MSAGL (20), and 18 for libavoid with a crossing penalty (19), which runs once through the grid box. MSAGL also handles the frames as nested clusters, so it never runs through a frame or the grid. libavoid knows no containers: its one "node crossing" is a run through the grid box.
- **The grid with a loop limit (07) shows the risk of a time budget.** In 5 of 38 edges the JointJS default limit of 2000 loops ran out, and the fallback pattern crossed nodes.
- **Octilinear (09)** gives the shortest routes after center-to-center, but the most crossings and bends here.

## The samples

<a id="00"></a>
### 00 · As stored in the L4 file
![00](00-stored.svg)
The routes drawn by hand in the ontology diagram editor (`lineShape: orthogonal`): a reference for what a person accepted. Several runs are shared by two edges, and 8 edges cross a node or frame.

<a id="01"></a>
### 01 · Center-to-center (today's Layout Edges)
![01](01-center-to-center.svg)
The only algorithm in `edge-layouter` today. It is the shortest by far, with no bends, but 6 lines pass through other nodes and 31 of 38 edges are diagonal.

<a id="02"></a>
### 02 · Pattern, fixed direction left→right
![02](02-pattern-horizontal.svg)
Like draw.io `elbow=horizontal`: every edge leaves and enters on a left or right side, as a Z with its middle segment centred. Edges between nodes stacked vertically get long detours, and the other nodes are ignored.

<a id="03"></a>
### 03 · Pattern, fixed direction top→bottom
![03](03-pattern-vertical.svg)
Like draw.io `elbow=vertical`. This diagram is laid out top-down, but the side-by-side nodes (Productionization steps, Status values) get U-turns.

<a id="04"></a>
### 04 · Pattern, free sides (fewest bends)
![04](04-pattern-free.svg)
Like draw.io `orthogonalEdgeStyle` or React Flow `smoothstep`: the side pair with the fewest bends, then the shortest; every end at the centre of a side. It has the fewest crossings of all, because edges go straight through nodes instead of around them.

<a id="05"></a>
### 05 · Pattern, free sides, ports spread and ordered
![05](05-pattern-free-spread.svg)
04 followed by the spreading step: ends on one side are ordered and spaced 12 px apart, and so are segments that share a line. Overlap falls from 10,421 to 1,913 px, but nodes are still crossed.

<a id="06"></a>
### 06 · Pattern, side pair chosen by score
![06](06-pattern-scored.svg)
For each edge all 16 side pairs are built as patterns and scored: nodes crossed × 3000 + bends × 50 + length. The cheapest wins, then the ends are spread. No search is needed, and no node is crossed on this diagram. It is a candidate for a first version or for the dragging preview, but on a crowded diagram some edge may have no free pattern.

<a id="07"></a>
### 07 · Grid A* (JointJS manhattan style)
![07](07-grid-manhattan.svg)
A* on a 10 px grid around 10 px padded nodes, with a turn penalty of 5. After 2000 loops it gives up and falls back to a pattern (JointJS defaults). 5 edges fell back, and those cause all 8 node crossings. The low turn penalty gives staircase-like routes (84 bends).

<a id="08"></a>
### 08 · Grid A*, no loop limit
![08](08-grid-manhattan-unlimited.svg)
07 without the limit: every edge is searched and none crosses a node. With no nudging, though, edges pile onto the same grid lines (8,278 px of overlap).

<a id="09"></a>
### 09 · Grid A* octilinear (JointJS metro style)
![09](09-grid-metro.svg)
Eight directions, at most 45° per step. It gives the shortest routes after center-to-center, but the diagonals cross each other often (50 crossings).

<a id="10"></a>
### 10 · Ruler grid + Dijkstra (jose-mdz style)
![10](10-ruler-grid.svg)
Lines along each node's edges plus 10 px margin, and the midlines between them; Dijkstra with a turn penalty prefers the midlines. Edges run in the middle of channels, but one edge at a time and with no nudging, so edges in the same channel share its midline.

<a id="11"></a>
### 11 · Orthogonal visibility graph + A*, no nudging
![11](11-ovg-no-nudging.svg)
The first half of libavoid: lines through all node corners (10 px clearance), A* on length + 40 per bend. Routes hug the nodes at exactly the clearance, so parallel edges lie on top of each other (8,477 px of overlap).

<a id="12"></a>
### 12 · Visibility graph + A* + ordering + nudging
![12](12-ovg-nudged.svg)
11 followed by the second half: segments on a shared line are ordered, spread 12 px apart, and middle segments are centred in their free channel (the Wybrow et al. 2009 recipe). This is the "patterns first, then visibility graph + nudging" target of the report's summary. The ordering here is simple: it tries every order of a small group and keeps the one with the fewest crossings.

<a id="13"></a>
### 13 · Cost preset: shortest first (lexicographic)
![13](13-ovg-shortest.svg)
12 with a bend cost close to 0: the shortest path, with bends only breaking ties (Hegemann & Wolff 2023). On this diagram it hardly differs from 12 (one more bend, 19 px shorter), because length already dominates at a bend cost of 40.

<a id="14"></a>
### 14 · Cost preset: fewest bends
![14](14-ovg-fewest-bends.svg)
12 with a bend cost of 400 (like yFiles `EDGE_BENDS`). Routes take longer detours to save a bend: 47 bends instead of 72 and 21 crossings instead of 35, for about 9 % more length. Of all the sketches, this looks closest to a hand-made diagram.

<a id="15"></a>
### 15 · Avoiding nodes, fixed direction top→bottom
![15](15-ovg-vertical-flow.svg)
12 with ends only on top and bottom sides (a global direction option, figure 4). The side-by-side nodes force long loops, which gives 44 crossings and the greatest length. A fixed direction suits layered diagrams, not this one.

<a id="16"></a>
### 16 · Multi-pass: rip up and reroute crossings
![16](16-ovg-ripup.svg)
12 followed by up to 4 passes: edges with crossings are routed again with a cost of 150 per crossing. A new route is kept only if the whole diagram, nudged, scores better. Crossings fell 35 → 24 → 21, and it took about 25 times as long as 12.

<a id="17"></a>
### 17 · Bundled trunks (tree style)
![17](17-bundled.svg)
Edges that share their busier end form a group (11 groups). Group members are routed one after another, and running on a segment another member already uses costs only 25 % of its length. Shared runs are drawn as one line, with a dot where a trunk splits (the "tree style" of idea 0001 Q8). See the Status values, the Productionization steps and Engineer. Overlap inside a trunk is intended and is not counted.

<a id="18"></a>
### 18 · libavoid-js (real library)
![18](18-libavoid.svg)
libavoid 0.5 as WebAssembly in Node, orthogonal, with 10 px buffer, 12 px nudging distance and segment penalty 50. Each node has a shared pin at the centre of each side, and libavoid picks one. libavoid has no containers, so frames, the grid and its bars are not obstacles, and edges to them end at the side centre facing the other end. That is why one route runs through the grid box. It routes all 38 edges in 20 ms, with full nudging and no overlap.

<a id="19"></a>
### 19 · libavoid-js with crossing penalty 200
![19](19-libavoid-crossing.svg)
18 with `crossingPenalty = 200` (libavoid marks this experimental). Crossings fall from 27 to 18, and the run takes 64 ms instead of 20.

<a id="20"></a>
### 20 · MSAGL rectilinear router (real library)
![20](20-msagl.svg)
`@msagl/core` 1.1 (TypeScript), with frames and the grid passed as nested clusters, 10 px padding and 12 px edge separation. It is the only router here that understands containers, so it never runs through a frame, and it ties with 19 for the fewest crossings (18). Ends may be anywhere on a border, not only at side centres. It is the slowest single pass here (267 ms).

<a id="21"></a>
### 21 · Drawing: rounded corners + line jumps
![21](21-drawing-rounded-jumps.svg)
The routes of 16, drawn with radius-8 corners and an arc jump on the horizontal edge at each crossing (draw.io `rounded=1`, `jumpStyle=arc`). The points are the same; only the drawing differs, which is why the report puts these options in the drawing layer.

## How the samples were made

The scripts are not in the repo; no spec covers them yet. They lived in a session scratchpad: the tester's `readOntologyLayout` exports the diagram, one Node script runs libavoid-js and @msagl/core, and another runs the sketches, measures them and writes these SVGs. They can be added under a spec if the samples are to be kept up to date.
