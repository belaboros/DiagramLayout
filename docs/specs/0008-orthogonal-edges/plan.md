# Plan 0008 · Orthogonal option for Layout Edges

- **Status:** approved
- **Spec:** [spec.md](spec.md)
- **Last updated:** 2026-12-22

## Approach
`edge-layouter` gets its own algorithm `orthogonal` in a new folder `src/orthogonal/`. It works in three steps: find a cheapest right-angled way for each edge on a grid of lines beside and between the shapes, move parallel stretches apart, and fit the ends to the outlines. An algorithm can say that its routes are right-angled ([ADR-1014](../../architecture/adr/1014-route-right-angled-edges-with-an-own-algorithm.md)); the editor then rounds the bends, re-routes an edge whose end is moved, and picks this algorithm after "Layout Nodes".

## Comparison with libavoid-js
A throw-away first version and libavoid-js 0.5.0 were tried outside the repo on all levels of the ACME ontologies (Node 26, developer's Mac). For libavoid-js, the setting with the fewest edge crossings among 36 tried is shown; crossings are between edges outside frames.

| | Own, first version | libavoid-js |
|---|---|---|
| Crossed shapes, all 8 levels | 0 | 11 |
| Crossings between edges | 144 | 163 |
| Bends | 154 | 180 |
| Stretches on top of each other, with the edges inside frames | 7 | 5 |
| Time for all 8 levels | about 40 ms | about 2.7 s (0.1 s without avoiding crossings, but then 231 crossings) |
| 200 shapes that don't overlap, 300 edges | 0.2 s | 1.5 to 2.2 s, without avoiding crossings |

libavoid-js has one set of obstacles for all edges, while the spec's *crossed shape* depends on the edge (frames around an end, bars of a grid). That explains part of its crossed shapes.

## Alternatives considered
- **libavoid-js:** see the table and ADR-1014.
- **ELK:** can't keep the shapes in place (idea Q1).
- **Bend points added to center-to-center improved:** its search moves ends of straight lines; nothing of it fits a route with bends.

## Components and files
| Path | New/changed | Responsibility |
|------|-------------|----------------|
| `libs/edge-layouter/src/orthogonal/index.ts` | new | The algorithm: order of the edges, two rounds, loops, result |
| `…/orthogonal/lines.ts` | new | The grid lines around an edge, and the cost of each step on them |
| `…/orthogonal/find-way.ts` | new | The cheapest way from one shape to the other (A*) |
| `…/orthogonal/search.ts`, `obstacle.ts` | new | Where to search (near, everywhere, through shapes), and the shapes in the way there |
| `…/orthogonal/routes.ts` | new | The two rounds of searches, and the spreading, for some edges among others that stay |
| `…/orthogonal/narrow.ts` | new | Where two shapes hardly face each other: tries their edges straight and bent, and keeps what leaves more room |
| `…/orthogonal/spread.ts` | new | Moves parallel stretches and ends apart |
| `…/orthogonal/order.ts`, `job.ts` | new | The order of stretches side by side; the types that the steps share |
| `libs/edge-layouter/src/box.ts` | new | Boxes around outlines, shared with `loop-around.ts` |
| `…/orthogonal/ends.ts` | new | Places where a route may start, placed ends, fitting to the outline |
| `…/orthogonal/loops.ts` | new | Right-angled loops |
| `libs/edge-layouter/src/types.ts`, `registry.ts` | changed | `Algorithm.rightAngled?`, also in `listAlgorithms()` |
| `libs/diagram-editor/src/edits/routes.ts`, `lay-out-all.ts` | changed | The bend radius of new routes |
| `libs/diagram-editor/src/edits/move-end.ts` | changed | Re-routes the edge if the algorithm is right-angled |
| `libs/diagram-editor/src/controller/commands.ts`, `create-editor.ts` | changed | The choice after "Layout Nodes"; sharp or rounded |
| READMEs of both libraries, `architecture.md` | changed | The new algorithm and flag |

`obstacles.ts` already decides which shapes are in the way of an edge; its rule is shared, not copied.

## Data and interfaces

### Finding a way
- Lines run 10 units beside each shape, in the middle of narrower gaps, and through the centres and shared parts of the edge's two shapes. The search looks near the edge first and further away only if no free way is found.
- Cost: length, plus an amount per bend, per crossed edge, per stretch closer than 5 units to a shape, and a very large one per crossed shape. Short edges go first; a second round knows all routes.
- Edges in `fixed`, such as those inside frames, count as known routes for crossings and for lying on top of each other. The first version ignored the second part, which caused its 7 overlaps.
- An edge with a placed end starts exactly there, leaving on that side.

### Spreading
Stretches of different edges that run side by side get an order that avoids new crossings, then move apart to 12 units within the room that shapes and outlines leave. Where there is less room, the distance shrinks evenly. Stretches of `fixed` edges don't move.

### Bends in the editor
A route from a right-angled algorithm gets `bendRadius` 8, or none if the option Edges of "Layout Nodes" is set to sharp. Routes from other algorithms get none, as today.

### Moving an end
`moveEnd` places the end as today. If the chosen algorithm is right-angled, it then calls `rerouteEdges` with all other edges in `keep`.

### After Layout Nodes
When the layout was applied, the first listed right-angled algorithm becomes the chosen one. It isn't run.

## Architecture impact
- **System level:** no new unit, dependency or edge between units. Root ADR-1014.
- **App level:** none; `layout-tester` gets the entry from the library.
- **Environment variables, datasets, languages:** none.

## Verification map
| Acceptance criterion | How it is verified |
|----------------------|--------------------|
| AC-1 | `registry` tests, unchanged expected layouts; `apps/layout-tester/tests/app-shell/app.test.tsx` |
| AC-2, AC-3, AC-5, AC-7 | `libs/edge-layouter/tests/orthogonal.test.ts`, on test and random diagrams |
| AC-4 | `ontologies.test.ts`: 0 crossed shapes at every level; crossings between edges at most 0, 0, 6, 19 (ACME B) and 0, 0, 51, 68 (ACME v4.0) |
| AC-6 | `orthogonal.test.ts` |
| AC-8 | `libs/diagram-editor/tests/bends.test.ts` |
| AC-9, AC-10 | `reroute.test.ts`; `libs/diagram-editor/tests/move.test.ts`, `move-end.test.ts`; e2e drag in `layout-tester` |
| AC-11 | `layout-nodes-command.test.ts`; e2e `layout-nodes.spec.ts` |
| AC-12 | `lay-out-all.test.ts` |
| AC-13 | `speed.test.ts`, on diagrams with separate shapes and on the random ones used today |
| AC-14 | `layouts.test.ts`; the user approves the pictures |
| AC-15 | `npm run check:size -w libs/diagram-editor`, `npm run check:package -w libs/edge-layouter` |

## Risks and mitigations
- **Speed where hundreds of shapes overlap:** the first version needed 0.4 s and 5.4 s for the two random diagrams of today's speed test, so one of them misses the limit of 0.5 s. T5 is there for this; if the limit can't be met, the spec comes back to the user.
- **Looks are a matter of taste** → pictures for approval in T6, before the editor work.
- **Upkeep:** we maintain a router of about 500 lines → rules checked on random diagrams, and approved layouts.

## Out of scope for this plan
- A release, and a change in OntologyTools.
