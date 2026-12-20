# Orthogonal edge routing: options, compared in pictures

- **Date:** 2026-12-18
- **Informs:** a future idea for an orthogonal algorithm in `edge-layouter` (spec 0001 shipped only center-to-center, see idea 0001 Q8)
- **Sources and notes:** [notes/orthogonal-edge-routing/sources.md](../notes/orthogonal-edge-routing/sources.md)
- **Pictures:** generated for this report, in [notes/orthogonal-edge-routing/img/](../notes/orthogonal-edge-routing/img/)
- **Samples on a real diagram:** 22 routers and options applied to the acme-b-v2.0 ontology (level 4), with fitness metrics, in [notes/orthogonal-edge-routing/samples/](../notes/orthogonal-edge-routing/samples/README.md); to compare them side by side, open [gallery.html](../notes/orthogonal-edge-routing/gallery.html) in a browser

## What this report is for

`edge-layouter` routes **edges only**. The user places the nodes, the library draws the edges. So the relevant tools are **orthogonal edge routers with fixed nodes**: yFiles EdgeRouter, libavoid (used by draw.io's new auto-route, Inkscape, Dunnart, ELK's libavoid connector), MSAGL's rectilinear router, JointJS manhattan, GoJS AvoidsNodes, draw.io's `orthogonalEdgeStyle`. Full orthogonal *layouts* (yFiles OrthogonalLayout, OGDF, ELK Layered) also move the nodes; they appear only in figure 14 for contrast.

Each figure below shows one option, with its variants side by side on the same nodes. Under each figure: the tools that offer it and the question to decide. After the figures: a summary table with a suggested first version, a chapter on **measuring fitness** (metrics to score a layout, figures 15–16), a chapter on **kinds of algorithm** (single pass, multi-pass, anytime; sources, sizes and timings; figure 17), and a chapter that sorts every option into **layouter, drawing, node editing and fitness**.

Legend: blue, pink, green and orange lines are edges; grey boxes are other nodes in the way; red dashed marks point at a problem; ✓ / ~ / ✗ in the captions say good / trade-off / bad.

---

## 1 · Line style

![Line style](../notes/orthogonal-edge-routing/img/01-line-style.svg)

The route (the bend points) and how it is **drawn** are two separate choices. Rounded corners and curves are a drawing step on top of the same orthogonal route.

| Variant | Offered by |
|---|---|
| Orthogonal, sharp corners | everyone |
| Rounded corners (radius, capped at half the shorter segment) | draw.io `rounded=1` + `arcSize`, JointJS `cornerType: cubic`, GoJS `corner`, React Flow `smoothstep`, Cytoscape `round-taxi`, MSAGL `CornerFitRadius` |
| Chamfered / octilinear (45°) | yFiles `OCTILINEAR`, JointJS `metro` router and `cornerType: line` |
| Curved over the orthogonal points | draw.io `curved=1`, GoJS Orthogonal + Bezier |

**Decide:** which drawing styles to offer. Sharp + rounded cover most needs and both map directly to draw.io (`rounded=0/1`).

## 2 · Basic route shapes

![Route shapes](../notes/orthogonal-edge-routing/img/02-route-shapes.svg)

Without obstacles, the pair of sides (out-side, in-side) and the relative position of the nodes fully determine the shape: **L** (1 bend), **Z** (2), **U** (2) or a **detour** (4). This "pattern" approach is what draw.io `orthogonalEdgeStyle`, React Flow `getSmoothStepPath` and JointJS `rightAngle` do.

**Decide:** nothing by itself, but it shows why side choice (figure 4) matters: the detour disappears when other sides are allowed.

## 3 · Where the middle segment of a Z goes

![Middle segment](../notes/orthogonal-edge-routing/img/03-middle-segment.svg)

| Variant | Offered by |
|---|---|
| Centred between the two sides | draw.io elbow, React Flow `stepPosition: 0.5`, Cytoscape `taxi-turn: 50%` |
| A fixed distance after the source / before the target | Cytoscape `taxi-turn` in px (negative = from target), Mermaid `stepBefore` / `stepAfter`, React Flow `stepPosition` 0 / 1 |
| Straight when the sides overlap | most routers do this automatically |
| Wherever the free channel is (with obstacles) | libavoid, MSAGL, yFiles (figure 6) |

**Decide:** default position (centre is the common default) and whether it is a user option.

## 4 · Which side an edge leaves and enters

![Side selection](../notes/orthogonal-edge-routing/img/04-side-selection.svg)

| Variant | Offered by |
|---|---|
| Fixed direction for all edges (left→right, top→bottom) | draw.io `elbow=horizontal/vertical`, Cytoscape `taxi-direction`, ELK layered direction |
| Free: router picks the cheapest side pair | yFiles free port candidates, JointJS `startDirections` all four, GoJS `Spot.AllSides`, Cytoscape `auto` |
| Restricted set of sides per node or edge | draw.io `portConstraint=north/east/...`, JointJS `startDirections`, ELK `FIXED_SIDE` |
| Exact point pinned by the user | draw.io `exitX/exitY/entryX/entryY`, ELK `FIXED_POS`, libavoid pins |

This project already has hand-placed ends (spec 0001: "keep on move, reset on Layout Edges"). Those map to the last variant.

**Decide:** free choice, a global direction, or both as an option. And whether a hand-placed end pins only the side or the exact point.

## 5 · Several edges leaving one side

![Ports on one side](../notes/orthogonal-edge-routing/img/05-ports-on-one-side.svg)

| Variant | Offered by |
|---|---|
| All at the centre of the side | draw.io default, Graphviz ortho, React Flow (one handle) |
| Spread evenly | ELK `portAlignment: DISTRIBUTED`, GoJS side spots, yFiles `uniformPortAssignment` |
| Spread and **ordered** by the direction of the other end | GoJS (`computeOtherPoint`), yFiles, ELK (port ordering) |
| Bundled into a trunk with junctions (bus, hyperedge) | ELK `mergeEdges` + `junctionPoints`, yFiles buses / edge groups, libavoid hyperedges, Cytoscape `taxi` |

**Decide:** spread-and-ordered is the usual target. The bundled trunk is the "tree style" that was offered in idea 0001 Q8; it could be a separate algorithm.

## 6 · Other nodes in the way

![Obstacles](../notes/orthogonal-edge-routing/img/06-obstacles.svg)

| Variant | Offered by |
|---|---|
| Ignore other nodes | draw.io `orthogonalEdgeStyle`, React Flow, Cytoscape, JointJS `orthogonal` |
| Avoid them | libavoid (and draw.io `libavoidRouting=1`), yFiles EdgeRouter, MSAGL, JointJS `manhattan`, GoJS `AvoidsNodes`, Visio |
| ...with a clearance margin | libavoid `shapeBufferDistance`, yFiles `minimumNodeToEdgeDistance`, ELK `spacing.edgeNode`, GoJS `avoidableMargin`, JointJS `padding`, MSAGL `Padding` |
| ...centred in the free channel | libavoid nudging, MSAGL, yFiles ChannelEdgeRouter |

**Decide:** this is the biggest single choice. Without avoidance the router is small and fast (patterns, figure 14 left). With avoidance it needs a path search (figure 14 middle) and spacing step (figure 8).

## 7 · Cost weights: bends vs length

![Bends vs length](../notes/orthogonal-edge-routing/img/07-bends-vs-length.svg)

A searching router scores every candidate route. The usual terms are length, number of bends, crossings, and (heavily) passing through a node.

| Offered by | Settings |
|---|---|
| yFiles | `PenaltySettings`: length 2, bend 3, crossing 1, node crossing 3000, ...; presets BALANCED / EDGE_BENDS / EDGE_CROSSINGS / EDGE_LENGTHS |
| libavoid | `segmentPenalty` (per bend), `crossingPenalty`, `reverseDirectionPenalty`, ... |
| MSAGL | `BendPenaltyAsAPercentageOfDistance` |

**Decide:** expose raw weights, a few presets (like yFiles), or nothing (fixed sensible defaults).

## 8 · Two edges in the same channel (nudging)

![Parallel segments](../notes/orthogonal-edge-routing/img/08-parallel-segments.svg)

After each edge has a route, segments that share a line are pulled apart and **ordered** so the separation adds no crossings. This is the second half of libavoid (Wybrow et al. 2009) and of yFiles ChannelEdgeRouter.

| Variant | Offered by |
|---|---|
| Fixed gap between parallel segments | libavoid `idealNudgingDistance` (4), ELK `spacing.edgeEdge`, yFiles `minimumEdgeDistance`, MSAGL `EdgeSeparation`, draw.io `libavoidSpacing` |
| Spread over the whole free channel | yFiles ChannelEdgeRouter (segment distribution), libavoid "unifying" step |
| Also separate the segments touching nodes | libavoid `nudgeOrthogonalSegmentsConnectedToShapes` |

**Decide:** fixed gap (12 px would match today's parallel-edge spacing in spec 0001) or spread over the channel.

## 9 · How a crossing is drawn

![Crossings](../notes/orthogonal-edge-routing/img/09-crossings.svg)

Line jumps are a **drawing** option, independent of the router. None of the routing engines computes them; editors add them when drawing.

| Variant | Offered by |
|---|---|
| Arc | draw.io `jumpStyle=arc`, GoJS `JumpOver`, JointJS `jumpover`, Visio |
| Gap | draw.io `jumpStyle=gap`, GoJS `JumpGap`, JointJS `jump: gap`, Visio |
| Sharp | draw.io `jumpStyle=sharp` |
| Square, n-sided | Visio |

Visio also sets **which** edge jumps (horizontal lines, vertical lines, last routed...). draw.io stores the style per edge with `jumpSize`, so "Copy for Draw.io" can just write the style key and draw.io draws the jumps.

**Decide:** whether the tester draws jumps itself, or only passes `jumpStyle` through to draw.io.

## 10 · Minimum length of the first and last segment

![End segment length](../notes/orthogonal-edge-routing/img/10-end-segment-length.svg)

A straight stub ("jetty") before the first bend keeps the arrowhead and the exit direction visible.

| Offered by | Setting |
|---|---|
| draw.io | `jettySize` (number or `auto`), `sourceJettySize`, `targetJettySize` |
| yFiles | `minimumFirstSegmentLength`, `minimumLastSegmentLength` |
| GoJS | `fromEndSegmentLength`, `toEndSegmentLength` |
| JointJS / React Flow | `padding` / `margin`, `offset` (20) |

**Decide:** a default stub length (draw.io uses 10 or auto; 15–20 px is common), and whether a short stub may change the chosen side (right picture).

## 11 · Several edges between the same nodes, self-loops

![Multi-edges and self-loops](../notes/orthogonal-edge-routing/img/11-multi-edges-self-loops.svg)

Spec 0001 already spreads parallel center-to-center edges 12 px apart and draws loops for self-connected shapes. The orthogonal version needs the same: separate ports and nested middle segments, and loops around a corner.

| Offered by | Setting |
|---|---|
| ELK | `selfLoopDistribution` (EQUALLY / NORTH / NORTH_SOUTH), `selfLoopOrdering`, `spacing.nodeSelfLoop` |
| draw.io | `orthogonalLoop`, `loopEdgeStyle` |
| yFiles | penalty for single-side self-loops |

**Decide:** loop placement (which corner; one side vs around a corner).

## 12 · Snap segments to a grid

![Grid](../notes/orthogonal-edge-routing/img/12-grid.svg)

| Offered by | Setting |
|---|---|
| yFiles EdgeRouter | grid spacing; inner segments on grid lines |
| JointJS manhattan | `step` (the search grid, 10) |
| yFiles BusRouter | `gridRoutingEnabled`, `gridSpacing` |

**Decide:** whether to snap to a grid (draw.io diagrams usually have a 10 px grid).

## 13 · What happens when a node moves

![Rerouting policy](../notes/orthogonal-edge-routing/img/13-rerouting-policy.svg)

| Variant | Offered by |
|---|---|
| Re-route everything | GoJS `adjusting: None`, Visio "Reroute freely" |
| Re-route only edges of the moved node | yFiles scope "edges at affected nodes", libavoid incremental routing |
| Re-route only if the old route became bad | yFiles `PATH_AS_NEEDED` / `SEGMENTS_AS_NEEDED`, Visio "As needed" / "On crossover" |
| Keep bends, only move the ends | GoJS `adjusting: End`, draw.io manual waypoints |
| Never | Visio "Never", yFiles `IGNORE` |

Spec 0001 already decided parts of this for center-to-center (edges of the moved shape re-route; edges inside frames keep their bends). The open question is only for orthogonal routes with obstacle avoidance: moving one node can block **other** edges' routes.

**Decide:** when a moved node lands on an unrelated edge, re-route that edge too ("as needed"), or leave it.

## 14 · How the route is searched

![Path search](../notes/orthogonal-edge-routing/img/14-path-search.svg)

| Approach | How | Used by | Cost |
|---|---|---|---|
| Fixed patterns | L / Z / U from the side pair, no search | draw.io `orthogonalEdgeStyle`, React Flow, Cytoscape, JointJS `rightAngle` | Small, instant; ignores obstacles |
| Grid search | A* / Lee maze search over grid cells with a bend cost | JointJS `manhattan` / `metro` | Medium; grid-bound, can give up (`maximumLoops`) |
| Orthogonal visibility graph + nudging | A* over lines through node edges, then order and separate segments | libavoid, MSAGL, yFiles EdgeRouter | Larger to write; best quality |
| Full orthogonal layout | Topology-shape-metrics: planarize, minimise bends by min-cost flow, compact | yFiles OrthogonalLayout, OGDF | Moves nodes, so not this library's job |

There is also a **buy** option: `libavoid-js` (libavoid compiled to WebAssembly, npm, LGPL-2.1), which draw.io itself now uses for its auto-route. It would need a root ADR (new external dependency, licence, WASM in browser and Node).

A middle way between grid search and the visibility graph is the **ruler grid** of the jose-mdz TypeScript write-up: lines along the (margin-grown) node edges form uneven cells, then Dijkstra with a turn penalty. There is no grid step to tune, but it routes one edge at a time and has no nudging.

**Decide:** patterns first (cheap, draw.io-like), our own visibility-graph router, or libavoid-js.

## What the literature adds

- **The standard recipe** (Wybrow, Marriott, Stuckey 2009, behind libavoid): (1) orthogonal visibility graph through all node corners and ports; (2) A* over (point, direction) with cost = f(length, bends) and a heuristic "Manhattan distance + bends still needed"; (3) order the edges that share segments so crossings are minimal and sit at the ends of shared runs; (4) nudge: centre segments in their channel, keep the order, separate by a gap. The paper reports that centring costs almost nothing.
- **What readers care about most:** crossings (Purchase 1997: "by far the most important"), then bends. That argues for spending effort on ordering (figures 5 and 8) before fancy cost tuning.
- **Cost model choice:** weighted (length + k · bends; tunable, as libavoid and yFiles) or lexicographic (shortest first, then fewest bends; no parameter, Hegemann & Wolff 2023).
- **Crossing handling options:** ignore; a crossing penalty in the search (depends on routing order); a cheap post-pass so two edges cross at most once (Hegemann & Wolff); rip-up-and-reroute (slower, better).
- **Interactive speed:** EditLens replaced Wybrow's global nudging with a local per-channel version to keep dragging smooth. Rerouting everything is fine up to about 100 nodes.
- **Reference implementations to read:** libavoid (C++, and libavoid-js), [sunsided/connector-routing](https://github.com/sunsided/connector-routing) (Rust; the most complete open pipeline: ports, visibility graph, A*, ordering, nudging, hops, hyperedges, invalidation), React Flow `getSmoothStepPath` and draw.io `OrthConnector` (patterns).

---

## Summary: the decisions, with a suggested first version

The "suggested v1" column is a starting point for discussion, not a decision.

| # | Option | Variants | Suggested v1 |
|---|---|---|---|
| 1 | Line style | sharp · rounded · octilinear · curved | sharp + rounded (both are draw.io styles) |
| 3 | Middle segment | centred · near source · near target · in the free channel | centred; free channel once obstacles are avoided |
| 4 | Side choice | fixed direction · free (fewest bends) · restricted · pinned | free, with an optional global direction |
| 5 | Several edges on a side | centre · spread · spread + ordered · bundled trunk | spread + ordered; trunk as a separate "tree" algorithm later |
| 6 | Obstacles | ignore · avoid · + clearance · + centred | avoid with clearance (this is what makes it better than draw.io's default) |
| 7 | Cost weights | fixed defaults · presets · raw weights | fixed defaults |
| 8 | Parallel segments | none · fixed gap · spread over channel | fixed gap 12 px, ordered |
| 9 | Crossings | plain · arc · gap · sharp · square | plain in the tester; pass `jumpStyle` to draw.io |
| 10 | Stub length | 0 · fixed · auto | fixed, about 15 px |
| 11 | Self-loops, multi-edges | — | needed (same rules as center-to-center) |
| 12 | Grid | off · on | off |
| 13 | On node move | everything · moved node's edges · as needed · keep bends · never | moved node's edges (as today), plus "as needed" for blocked edges |
| 14 | Search | patterns · grid A* · visibility graph · libavoid-js | patterns first, then visibility graph + nudging |

---

## Measuring fitness

Goal: a function that takes the shapes and the routed edges and returns numbers that say how good the edges are, so that algorithms and options can be compared automatically and regressions caught in tests.

**What exists.** No tool found exposes a score for a *finished* layout: yFiles, libavoid, MSAGL and JointJS use their cost terms only *inside* the route search, per edge, and draw.io measures nothing. Scores of a whole drawing come from graph-drawing research: OGDF `LayoutStatistics`, greadability.js, GLAM, Dunne & Shneiderman's readability metrics, Mooney et al.'s metric landscape. The candidates below combine both sources.

![Defects to count](../notes/orthogonal-edge-routing/img/15-fitness-defects.svg)

![Costs to minimise](../notes/orthogonal-edge-routing/img/16-fitness-costs.svg)

### Candidate metrics

"Kind": **defect** = should be 0, a counted rule violation; **cost** = lower is better, never 0. Weights are the documented defaults of the router cost functions (yFiles `EdgeRouterCosts`, libavoid, MSAGL, JointJS).

| # | Metric | How to compute | Used by (default weight) | Kind | Lines |
|---|---|---|---|---|---|
| M1 | Edge crosses a node | segments of an edge passing through a shape it does not attach to; count, or length inside | OGDF `numberOfNodeCrossings`; yFiles **3000**; libavoid: forbidden; Dunne "edge tunnels" (< 2 %) | defect | both |
| M2 | Edge–edge crossings | pairs of segments of different edges that intersect | OGDF `numberOfCrossings`; yFiles **1**; libavoid `crossingPenalty` (0, "sensible" 200); greadability; Purchase; Mooney | cost | both |
| M3 | Crossings of edges at one node | M2, but both edges share a node | yFiles **7** | cost | both |
| M4 | Self-crossing | an edge crosses itself | yFiles **50** | defect | ortho |
| M5 | Bends | bend points per edge, summed | OGDF `numberOfBends`; yFiles **3**; libavoid `segmentPenalty` (10); MSAGL 4 % of the end-to-end distance per bend; JointJS 5 per turn | cost | ortho |
| M6 | Length | sum of route lengths; better as ratio to the shortest possible (Manhattan or straight distance) | OGDF `edgeLengths`; yFiles **2**; libavoid, MSAGL, JointJS (base cost) | cost | both |
| M7 | Overlapping / too close parallel segments | length of segments of different edges closer than the gap (0 = on the same line) | yFiles **5**; libavoid `fixedSharedPathPenalty`, nudging; GoJS `linkSpacing` | defect | ortho |
| M8 | Too close to a foreign node | length of segments within the clearance of a shape they don't attach to | yFiles **10**; libavoid `shapeBufferDistance` (hard); JointJS padding | defect | both |
| M9 | Ends on one point / shared end path | pairs of edge ends closer than the gap on one side | libavoid shared-path options; yFiles port crossing **13** | defect | both |
| M10 | End too near a node corner | distance from end to nearest corner below a minimum | yFiles **6** | defect | ortho |
| M11 | Stub too short | first or last segment shorter than the minimum | yFiles **12**; draw.io `jettySize` | defect | ortho |
| M12 | Wrong side | end on a side the options or the user did not allow | yFiles **10000**; libavoid `portDirectionPenalty`; JointJS directions (hard) | defect | ortho |
| M13 | Going backwards | segments moving away from the target, or against the main direction | yFiles monotony **14**; libavoid `reverseDirectionPenalty`; Purchase "flow" | cost | both |
| M14 | Crossing angle | mean deviation of crossing angles from 70° | greadability, Dunne (ideal 70°, eye tracking) | cost | straight |
| M15 | Angular resolution | at each node, smallest angle between its edges vs 360°/degree | greadability, GLAM, OGDF `angles`, Purchase | cost | straight |
| M16 | Edges cross labels | edges through node or edge labels | yFiles **13** each | defect | both |
| M17 | Change from previous route | how far a route moved from its earlier path (stability while editing) | yFiles sketch violation **5** | cost | both |
| M18 | Self-loop on one side only | — | yFiles **9** | cost | ortho |
| M19 | Edge-length uniformity | coefficient of variation of edge lengths | GLAM, Mooney | cost | straight |
| — | Node overlap, area, stress, neighbourhood | depend on node positions | OGDF, Mooney, GLAM | — | not for an edges-only router; at most an input check |

M14, M15 and M19 matter for center-to-center today; for orthogonal routes crossing angles are always 90° and M15 does not apply.

### How tools combine them

- **Weighted sum** of all terms (yFiles, libavoid, MSAGL, JointJS). Simple, tunable; the weights need care.
- **Tiers through huge weights**: yFiles wrong side 10000 ≫ node crossing 3000 ≫ everything else (1–50). In effect: first never break a rule, then minimise the rest.
- **Hard constraints**: libavoid never crosses shapes and keeps `shapeBufferDistance`; JointJS keeps allowed directions.
- **Lexicographic**: compare by the first metric, break ties with the next (Hegemann & Wolff: shortest, then fewest bends). No weights to tune.
- **Named presets** instead of raw weights: yFiles BALANCED, EDGE_BENDS, EDGE_CROSSINGS, EDGE_LENGTHS.
- **Normalised to [0, 1], higher is better** (greadability, Dunne, Mooney): `1 − violations / maximum possible`. Crossings: `1 − c / cMax`, with `cMax` = pairs of edges that share no node. Length: shortest possible ÷ actual. This makes diagrams of different sizes comparable; MSAGL's "bend cost = 4 % of the distance" does the same for weights.

### Which metrics matter most (user studies)

1. **Edge crosses a node**: treated as forbidden or near-forbidden by every router.
2. **Edge–edge crossings**: "by far the most important" (Purchase 1997), confirmed for path tracing (Ware et al. 2002).
3. **Bends / continuity**: second in both studies.
4. **Length**: matters for following a path (Ware et al.).
5. **Spacing, clearance, stub, corner rules**: no studies; every router enforces them because overlaps make edges ambiguous.

### A possible shape for this project (for discussion)

Not a decision; it shows how the candidates could fit the repo.

- A pure function next to the layouter, e.g. `measureEdges(input, routes, options) → { defects, costs, score, perEdge }`:
  - `defects`: counts of M1, M4, M7–M12 (M16 once labels are routed). The hard rules of `tests/rules.ts` become such defects.
  - `costs`: raw M2, M3, M5, M6 (as ratio), M13; and M14, M15 for straight lines.
  - `score`: tiered, defects first, then a normalised weighted sum of the costs in [0, 1], so diagrams of different size compare.
  - `perEdge`: the same numbers per edge, so the tester can colour the worst edges.
- **In tests**: defects must be 0 for every test diagram; costs must not get worse than the approved layout (a regression check that needs no exact match).
- **In the tester**: a fitness panel next to "Layout Edges" showing the numbers for the current layout and for each option of the "▾" menu, to compare them.
- **In an algorithm**: the same terms as the search cost (figure 7), so what the router optimises and what the tests measure agree.

**Decide:** which metrics; defects as hard rules or as heavy weights; weighted sum, tiers or lexicographic; normalised score or raw numbers; and whether the score is only a test tool or also shown in the tester.

---

## Kinds of algorithm: single pass, multi-pass, anytime

![Algorithm types](../notes/orthogonal-edge-routing/img/17-algorithm-types.svg)

Edge routers fall into three kinds by **how they run**:

- **(a) Single pass (greedy, constructive):** route each edge once, in a fixed order, then maybe a fixed clean-up. Time is predictable, but an early edge can block a later one; yFiles warns that "the processing order may affect the quality".
- **(b) Multi-pass (repair):** after a first pass, measure, rip up the worst edges and route them again. It ends after a bounded number of passes or when nothing improves.
- **(c) Anytime (open-ended search):** keep changing and measuring until a time or iteration budget runs out, then return the best so far (genetic algorithms, simulated annealing, force-directed iterations).

The timings below come from the sources, measured on the hardware named there; "≈" marks estimates. Sizes are *nodes / edges*.

### (a) Single pass

| Algorithm | How it works | Measured size and time | Fits when | Source |
|---|---|---|---|---|
| Pattern templates | L / Z / U from the side pair, constant work per edge, no obstacle avoidance | none published; constant per edge | any size, live dragging, fallback when a search fails | draw.io `orthogonalEdgeStyle`; React Flow `getSmoothStepPath`; [JointJS orthogonal](https://docs.jointjs.com/api/routers/) |
| Grid A* per edge | A* on a grid of `step` px with a turn penalty; gives up after `maximumLoops` (2000) and falls back to a pattern | none published | small diagrams on a grid; the loop cap is a built-in time budget | [JointJS manhattan / metro](https://docs.jointjs.com/api/routers/); [GoJS AvoidsNodes](https://gojs.net/latest/intro/routers.html) |
| Orthogonal visibility graph + A* + nudging (libavoid) | graph through all node corners in O(n²); A* per edge on length + bends; then order and nudge | C++, 2009 PC: 26/25 in 12 ms · 64/63 in 40 ms · 100/99 in 111 ms · 231/276 in 330 ms · 305/413 in 1010 ms (605 ms of that is nudging) | fixed nodes, orthogonal, up to ≈ 100–150 nodes on drop | [Wybrow et al. 2009](https://users.monash.edu/~mwybrow/papers/wybrow-gd-2009.pdf) |
| Incremental visibility graph (libavoid) | update only the parts of the graph and the routes a moved node affects | claims "fast enough during direct manipulation"; no numbers | dragging | Wybrow et al. GD 2005, [doi 10.1007/11618058_40](https://doi.org/10.1007/11618058_40) |
| 1-bend visibility graph | smaller graph of one-bend connections between corners | "significant" speed-up; no numbers | faster libavoid-style routing | [Marriott et al. 2014](https://users.monash.edu/~mwybrow/papers/marriott-diagrams-2014.pdf) |
| Lightweight visibility graph + random offsets (EditLens) | ports only at centres and corners, A* with a timeout, random small offsets instead of global nudging | libavoid at 65/130: 100 ms to reroute 2 edges, "the upper limit for interactive frame rates"; 300/600: ≈ 20 s | shows that global nudging is too slow per frame beyond ≈ 100 edges | [Gladisch et al.](https://arxiv.org/abs/1612.05064) |
| Sparse visibility (cone spanner + KD-tree hulls, MSAGL) | keep one visibility edge per cone, group nodes in hulls, shortest path, spline fit | 1138/1458: full graph 95 s, sparse + KD-tree 5 s (≈ 20 % longer edges) | large graphs, polyline or spline, batch | [Dwyer & Nachmanson 2009](https://www.microsoft.com/en-us/research/publication/fast-edge-routing-for-large-graphs/) |
| MSAGL rectilinear router | sparse orthogonal visibility graph, path search, nudging; TypeScript (`@msagl/core`) | none published | orthogonal routing in JS/TS, a library to read or use | [@msagl/core source](https://cdn.jsdelivr.net/npm/@msagl/core@1.1.23/src/routing/rectilinear/SparseVisibiltyGraphGenerator.ts) |
| Polyline / spline visibility routing (Graphviz) | shortest path among obstacle corners, then Bézier fit | O(n² log n) | curved edges; `splines=ortho` has no ports and no labels | [Dobkin et al. 1997](https://doi.org/10.1007/3-540-63938-1_68); [Graphviz splines](https://graphviz.org/docs/attrs/splines/) |
| Sleeve routing (Nachmanson & Chen 2026) | shortest path through a triangulation of the free space, then the funnel algorithm | in the browser: 407/2639 in 0.07 s · 3405/13832 in 1.5 s | very large graphs, not orthogonal | [arXiv 2605.17498](https://arxiv.org/html/2605.17498v1) |
| Channel routing in layers | edges run in the channels between node layers, segments assigned to tracks | none published | only layered layouts (ELK, yFiles hierarchic), not user-placed nodes | Sander, GD 2003, LNCS 2912 |
| Nudging post-pass | keep each route's topology, spread and centre segments (separation constraints or an LP) | "negligible" for centring; dominant on dense diagrams (above) | always, but on drop rather than per frame on large diagrams | Wybrow 2009; [Hegemann & Wolff 2023](https://arxiv.org/abs/2309.01671) |

### (b) Multi-pass, with a fixed end

| Algorithm | How it works | Measured size and time | Fits when | Source |
|---|---|---|---|---|
| Rip-up and reroute (yFiles) | after the first pass, reroute "the edges that are considered to have the worst paths", if time is left; the duration is a target, not a hard cap | none published | quality on demand, with a time budget | [yFiles EdgeRouter](https://docs.yworks.com/yfiles/doc/api/y/layout/router/polyline/EdgeRouter.html) |
| Crossing rerouting (libavoid) | detect crossing connectors, reroute them; cancellable with a progress callback | none published; marked "experimental, not recommended for normal use" | an optional extra pass where crossings matter | [libavoid](https://www.adaptagrams.org/documentation/namespaceAvoid.html) |
| Negotiated congestion (PathFinder) | reroute all edges repeatedly; shared channels get more expensive each round until nothing is shared | FPGA scale; rounds depend on the instance | many edges competing for narrow gaps | [McMurchie & Ebeling 1995](https://doi.org/10.1145/201310.201328) |
| PathFinder for connectors (Rust) | A* + negotiated congestion + ordering + exact nudging, deterministic edge order | 192 boxes / 300 connectors: ≈ 1.9 s whole pipeline (routing 0.5 s, nudging 0.3 s) | mid-size diagrams, batch or on drop | [sunsided/connector-routing](https://github.com/sunsided/connector-routing) |
| Hegemann & Wolff pipeline | ports, channel graph, Dijkstra (shortest, then fewest bends), remove repeated crossings, order, LP nudging | Java, laptop: up to ≈ 6 s at 150 nodes (degree 4) | best-quality orthogonal drawings, batch | [arXiv 2309.01671](https://arxiv.org/abs/2309.01671) |
| Local search on crossings | reroute the most-crossed edges while length and bends stay acceptable | not found | cheap improvement after a first pass | *unverified* |
| Exact: min-cost flow (Tamassia) | fewest bends for a fixed planar embedding | O(n² log n), O(n^1.5) improved | needs planarity and **moves nodes**; not for this library | [Bend minimisation](https://en.wikipedia.org/wiki/Bend_minimization) |
| Exact: ILP / SAT | bend minimisation or drawability as an integer or SAT problem | minutes for medium graphs | offline only; no ILP for fixed-node routing found | [TU Wien tr0402](https://www.ac.tuwien.ac.at/files/pub/tr0402.pdf); [arXiv 2508.19416](https://arxiv.org/abs/2508.19416) |

### (c) Anytime, stopped by a budget

| Algorithm | How it works | Measured size and time | Fits when | Source |
|---|---|---|---|---|
| Genetic algorithm (NSGA-II) for orthogonal drawings | chromosome = the order edges are inserted; objectives crossings, bends, length; population 30; stop after 10–20 generations without gain | 10–500 nodes; at 500: 317 crossings vs 608 without the GA; runtime "increases greatly" | offline; moves nodes. Idea that carries over: **search over the edge order** of a single-pass router | [Mendonça et al., GECCO 2011](https://groups.csail.mit.edu/EVO-DesignOpt/gecco2011Proceedings/proceedings/p925.pdf) |
| Simulated annealing (Davidson & Harel) | random moves of nodes, energy includes crossings, cooling schedule | "good results only up to around 30 nodes and 50 edges"; "time-consuming" | node layout, not routing; no annealing edge router for diagrams found | [doi 10.1145/234535.234538](https://doi.org/10.1145/234535.234538) |
| Force-directed edge bundling | edges become springs that attract similar edges; fixed schedule of 6 cycles | 235/2101 in 19 s · 1715/9780 in 80 s | fixed nodes, curved bundles, batch; not orthogonal | [Holten & van Wijk 2009](https://classes.engineering.wustl.edu/cse557/readings/holten-edgebundling.pdf) |
| Constrained stress with routes as obstacles | gradient steps on node positions keeping routes "impervious" | not found | layout that also moves nodes (Dunnart) | Dwyer, Marriott, Wybrow, GD 2008 |
| Time budget on a router | `stopDuration` (yFiles), `maximumLoops` (JointJS), progress callback (libavoid) | — | turns (a) or (b) into "best within N ms" | sources above |
| Machine learning | reinforcement learning to reduce crossings; neural-network layout | "mixed results"; all move nodes | research only; no ML connector router found | [arXiv 2509.06108](https://arxiv.org/abs/2509.06108) |

### Which kind fits where in this project

| Moment | Time available | Fits |
|---|---|---|
| While dragging (each frame) | ≈ 16 ms | patterns for all edges; or visibility-graph A* for **only the moved node's edges**, with a loop cap and a pattern fallback; skip global nudging |
| On drop | ≈ 100–300 ms | single pass: visibility graph + A* + nudging up to ≈ 100–150 nodes (Wybrow: 111–174 ms in C++; a TypeScript port must be measured) |
| "Layout Edges" button | ≈ 1 s | single pass, plus a few repair passes for crossings under a time budget |
| Explicit "improve" command or a test run | seconds | multi-pass (Hegemann & Wolff, PathFinder) or an anytime search over the edge order, scored by the fitness function |

- **Today's budget:** spec 0001's AC-33 requires `layoutEdges` to handle 200 shapes and 300 edges within 100 ms (400 ms on CI) for center-to-center ([speed.test.ts](../../../libs/edge-layouter/tests/speed.test.ts)). By Wybrow's C++ timings (231/276 in 330 ms), an obstacle-avoiding orthogonal router will not meet that. It needs its own budget in its spec, or a time-budget option.
- **Determinism:** (a) and (b) give the same result for the same input as long as the edge order is fixed. EditLens, genetic algorithms and annealing don't; they would need a fixed random seed so that the approved test layouts (ADR-1003) stay stable.
- **Anytime search fits the fitness function well:** the same `measureEdges` score can drive "keep if better", and the edge order is a small, natural search space for a fixed-node router.

**Decide:** which kind for "Layout Edges", which for dragging, whether to offer an "improve" command with a time budget, and the speed budget for the orthogonal algorithm.

---

## Options by layer: where each option belongs

Every option above lives in exactly one of three layers. The layer decides which component would own it (ADR boundaries: `edge-layouter` computes points and knows nothing about drawing or editing; `diagram-editor` draws and edits; the tester only wires them). A fourth group, **fitness** (previous chapter), measures results and changes nothing.

- **Layouter**: changes the *points* of a route. Lives in `edge-layouter` (`LayoutOptions` or the algorithm).
- **Drawing**: same points, different *look*. Lives in the editor's drawing code and in the draw.io style written by "Copy for Draw.io".
- **Node editing**: what happens to *nodes* while the user moves or resizes them, and when the layouter is called. Lives in `diagram-editor`.
- **Fitness**: scores a result. A pure function next to the layouter.

"Today" says whether the repo already has it (2026-12-18).

| Layer | Option | Variants | Fig. | draw.io key | Today |
|---|---|---|---|---|---|
| **Layouter** | Algorithm / line family | center-to-center · orthogonal · octilinear | 1 | `edgeStyle` | center-to-center |
| Layouter | Side choice | fixed direction · free (cheapest) · restricted set · pinned by user | 4 | `portConstraint`, `exitX/entryX` | hand-placed ends (`placed`) |
| Layouter | Main direction (when fixed) | left→right · top→bottom · per edge | 4 | `elbow=horizontal/vertical` | — |
| Layouter | Middle segment of a Z | centred · near source · near target · ratio · in free channel | 3 | — (draw.io centres) | — |
| Layouter | Ports on one side | centre · spread · spread + ordered | 5 | — | spread for parallel edges |
| Layouter | Bundling | separate · shared trunk with junctions | 5 | — | — |
| Layouter | Obstacles | ignore · avoid | 6 | `libavoidRouting=1` | ignore (straight lines) |
| Layouter | Node clearance | px margin around foreign nodes | 6 | — | — |
| Layouter | Segment spacing (nudging) | none · fixed gap · spread over channel | 8 | `libavoidSpacing` | `parallelGap` 12 |
| Layouter | Cost weights / preset | fixed · presets (balanced, fewest bends, fewest crossings, shortest) · raw weights | 7 | — | — |
| Layouter | Stub length | 0 · fixed px · auto | 10 | `jettySize`, `source/targetJettySize` | — |
| Layouter | Self-loops | corner · one side · nesting gap | 11 | `orthogonalLoop`, `loopStyle` | loops |
| Layouter | Snap route segments to grid | off · grid size | 12 | — | — |
| Layouter | No turning back (monotone) | off · horizontal · vertical · both | 16 | — | — |
| Layouter | Search method | patterns · grid A* · visibility graph · libavoid-js | 14 | — | — |
| Layouter | Which edges to route | all · only given ids · keep list | 13 | — | `keep`, `rerouteEdges(ids)` |
| Layouter | Re-route when blocked | never · as needed · always | 13 | — | — |
| **Drawing** | Corner style | sharp · rounded · chamfer · curved | 1 | `rounded`, `curved` | — |
| Drawing | Corner radius | px, capped at half the shorter segment | 1 | `arcSize` | — |
| Drawing | Line jumps at crossings | none · arc · gap · sharp · square | 9 | `jumpStyle` | — |
| Drawing | Jump size | px | 9 | `jumpSize` | — |
| Drawing | Which edge jumps | horizontal · vertical · last drawn | 9 | — (draw.io: the edge with the style) | — |
| Drawing | Junction dots on bundles | on · off | 5 | — | — |
| Drawing | Arrowheads, line colour, width | as in draw.io | — | `endArrow`, `strokeColor`, `strokeWidth` | from the file |
| **Node editing** | Snap to canvas grid while dragging | on · off · grid size | — | draw.io grid | yes |
| Node editing | Snap to other shapes (borders, middles) with guides | on · off | — | draw.io guides | yes |
| Node editing | Snap to equal spacing | on · off | — | draw.io guides | yes |
| Node editing | Lock to one axis | modifier key | — | Shift-drag | yes |
| Node editing | Resize nodes | frames only · every shape | — | — | frames only |
| Node editing | When to re-route | live while dragging · on drop | 13 | — | live (drag preview) |
| Node editing | Which edges to re-route on a move | all · the moved node's · as needed · keep bends · never | 13 | — | moved node's; frames keep bends |
| Node editing | Hand-placed ends on move / resize | keep relative place · reset | 13 | `exitX` stays relative | keep relative (spec 0001) |
| Node editing | Push other nodes away on drop | on · off | — | — (Visio) | — |
| Node editing | Snap so edges can be straight | align a node with the port of a neighbour | 3 | — | indirectly (middle snap) |
| **Fitness** | Metrics, combination, report | see chapter "Measuring fitness" | 15, 16 | — | hard rules in `tests/rules.ts` |

Two options look like drawing but are layouter options: **octilinear** changes the points (yFiles computes 45° segments), and **grid snapping of segments** moves them. Two look like layouter options but are drawing: **rounded corners** and **line jumps** draw the same points differently, and draw.io does both itself from the style keys.
