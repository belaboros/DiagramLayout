# Plan 0002 · Center-to-center improved edge layouter

- **Status:** approved
- **Spec:** [spec.md](spec.md)
- **Last updated:** 2026-12-20

## Approach
The algorithm starts from the center-to-center routes. Every group that crosses a shape **tries a fixed set of straight lines** between places on its two outlines and takes the best by the order of FR-3 and FR-5. It is a plain search over samples, one group after the other, without randomness. Then **at most two more rounds** search again for groups that still cross another edge, and for moved groups whose ends could lie better, against the present routes of all others (idea Q15). Groups that cross neither a shape nor an edge keep their routes. A **final pass** returns the moved groups that no longer need their places (idea Q18).

A second throwaway prototype, with these rounds on the present code:

| | Edge crossings ACME B L1–L4 | ACME v4.0 L1–L4 | Crossed shapes | 200 shapes, 300 edges, first run |
|---|---|---|---|---|
| Center-to-center | 0, 2, 7, 20 | 0, 1, 61, 77 | see spec | |
| Only avoiding shapes | 0, 0, 4, 22 | 0, 1, 65, 81 | 0, 0, 0, 0 and 0, 0, 1, 7 | about 235 ms |
| One round | 0, 0, 3, 17 | 0, 0, 49, 68 | the same | 476 ms |
| **Two rounds** | 0, 0, 3, 17 | 0, 0, 48, 68 | the same | 700 ms, too slow without further work |

A throwaway prototype of this search gave, on the developer's computer:

| Places per side (one per N units, at most M) | ACME B L1–L4 | ACME v4.0 L1–L4 | 200 shapes, 300 edges (random; first run, then later ones) |
|---|---|---|---|
| **N = 8, M = 24 (start with this)** | 0, 0, 0, 0 | 0, 0, 1, 7 | 431 ms, then about 375 ms |
| N = 12, M = 16 (fallback) | 0, 0, 0, 0 | 0, 0, 1, 7 | 249 ms, then about 195 ms |
| N = 12, M = 12 (too coarse) | 0, 0, 0, 0 | 0, 0, 1, **8** | 242 ms, then about 180 ms |

Before the search, its counts equal those of the spec's table. In 500 random diagrams no result was worse than center-to-center.

## Alternatives considered
- **Compute the exact best line from the tangents of all pairs of shapes:** finds every gap, but is much harder to build, and the preferences of FR-5 still need a search.
- **Samples plus lines past the corners of the shapes in between:** found all the 4-unit gaps tried (the plain search missed 8 of 170), but took 688 ms.
- **Move one end at a time:** faster, but misses routes for which both ends must move.
- **More than two rounds, or rounds over all groups:** hardly change the result and cost more time. The two rounds only search groups that cross an edge or have moved (idea Q15).

## Components and files
All in `libs/edge-layouter/`. Names may change, responsibilities not.

| Path | New/changed | Responsibility |
|------|-------------|----------------|
| `src/center-to-center-improved.ts` | new | The algorithm: order of the groups, rounds, choice of the best place |
| `src/search.ts` | new | Groups with their starting routes, and what each needs for its search |
| `src/known-routes.ts` | new | The present routes of the other edges; crossed edges and ends that are too close |
| `src/bundles.ts` | new, moved out of `center-to-center.ts` | Groups the edges between the same two shapes |
| `src/obstacles.ts` | new | Which shapes count for a group; whether a line crosses one or comes too close |
| `src/places.ts` | new | Places on an outline, and the lanes of a group along a line |
| `src/preference.ts` | new | Compares two places by the order of FR-5 |
| `src/crossing.ts` | changed | Also gives the part of a line inside an outline |
| `src/center-to-center.ts` | changed | Gives its groups with their routes, so that the new algorithm can start from them |
| `src/lanes.ts` | changed | Shares how far from the centre a line still clearly crosses a shape |
| `src/placed-end.ts` | changed | Also gives the distance of a point from an outline |
| `src/silhouette.ts` | changed | Also gives the direction away from a shape at a cut corner |
| `src/types.ts`, `layout-edges.ts`, `index.ts`, `registry.ts` | changed | Wider context (ADR-1006); second algorithm |
| `tests/crossed-shapes.ts` | new | Counts crossed shapes on sampled outlines, independently of `src/` |
| `tests/crossed-edges.ts` | new | Counts crossings between edges, independently of `src/` |
| `tests/improvement.ts` | new | What the new algorithm may change about center-to-center's routes: no more crossed shapes, no needless move |
| `tests/measure.ts` | new | Measures the speed in a process of its own, without the cost of recording the coverage |
| `tests/route-context.test.ts` | new | What `fixed` and `connected` hold for an algorithm, and that the default route stays if it returns none |
| `tests/rules.ts` | changed | Separates rules for every algorithm from those for center-to-center only |
| `tests/ontologies/*.json` | new | Geometry of seven ACME levels; the eighth is the test diagram below |
| `tests/layouts/diagrams/ontology-acme-b-l4.json` | new | ACME B v2.0 L4, with pictures |

No source change is expected in `diagram-editor` or `layout-tester`. `withShapes` already passes the present points of all edges.

## Data and interfaces
`RouteContext` gets `fixed` and `connected`, both lists of `RoutedEdge` (an edge with its points). Meaning and fallback: [ADR-1006](../../architecture/adr/1006-give-algorithms-the-routes-around-them.md). Nothing else in the public interface changes.

## Search rules
1. **Groups and starting routes:** groups as in center-to-center. Each entry of `connected` is a group of one; its default route is its starting route.
2. **Shapes that count** for a group: those with width and height, except the two own shapes, shapes around one of them, and shapes inside one of them. If one own shape contains the other, the shapes inside the outer one count (idea Q13). Containment uses `isInside`.
3. **Crossing:** the line runs inside the outline, more than 0.02 units deep and over more than 0.02 units of its length. The margin keeps rounding from turning a touch into a crossing. Two edges cross only if the ends of each are more than 0.02 units on different sides of the other, for the same reason.
4. **Who is searched first:** straight groups with at least one crossed shape; the rounds (rule 10) also search groups that cross an edge. Loops always stay, also the loop center-to-center draws when a shape is too close to the border around it. Edges with two placed ends stay.
5. **Order:** all groups that stay count as known first, with `fixed`. Then the others by the order of center-to-center's groups; each sees only known routes and becomes known itself.
6. **Places:** evenly spaced on each side of the box, put on the outline with `pointOfEnd`, at least 3 per side, plus the starting ends. A placed end is the only place on its shape.
7. **Line through two places:** the ends are where the line leaves the first shape and reaches the second, as in `lanes.ts`. Skip it if it only grazes an own shape (less than 1 unit deep, as `sidewaysShifts` does), runs through an own shape, or is shorter than 10 units from a shape to the one around it. A line from a placed end only has to stay out of both own shapes.
8. **Several lanes:** evenly spaced around the line. Where they don't fit at the wanted distance, shift the group sideways first, then shrink the distance. Skip places where it falls below 4 units, or below the starting distance if that is smaller.
9. **Comparison**, smaller first: crossed shapes; crossed known edges; ends closer than 4 units to a known end on the same shape; shapes closer than 5 units; ends closer than 12 units to such an end, where a group squeezed below the wanted distance counts one per lane; distance of the ends from the starting ends. All are sums over the group. Differences below 1e-6 are equal, and then the earlier place wins. In the first search, only places with fewer crossed shapes than the starting route count, and crossed edges rank just before the distance, because the rounds reduce them afterwards.

**Speed:** look only at shapes in the box around both own shapes. Stop counting above the best count so far. Test shapes that blocked earlier lines first. Skip places that face away from the other shape. Compute a later preference only if the earlier ones are not worse. Use the exact distance to an outline only when the box is closer than 5 units. Read coordinates by index in the tests that run for every line; taking points apart there made the drag step twice as slow.

**Rounds against edge crossings (idea Q15)** use the order of rule 9:

10. **Who is searched again:** after rule 5, all straight groups in the same order, if they cross another edge, or if they have moved. Everything else is known with its present route. Loops, `fixed` edges and edges with two placed ends never move.
11. **When a group moves again:** only to a place with fewer crossed shapes, or equally many and fewer crossed edges. A group that has already moved may also move for better ends (4, 5 and 12 units) if it crosses no more shapes and edges.
12. **End:** after two rounds, or after a round without a move.
13. **Back to the start:** a group that has moved returns to its starting route if that crosses no more shapes and edges than its present place (FR-2).
14. **Places are tested for shapes once:** the places of a group that cross the fewest shapes are kept, and every round chooses among them.
15. **Final pass (idea Q18):** after the last round, rule 13 is applied to all moved groups, again and again until none returns. A later move can make an earlier one unnecessary. The pass ends, because a returned group doesn't move again, and it never adds a crossing.

## Test data
- The eight levels are exported once from the tester's fixtures with its ontology import and the measurer of its tests. Like the existing diagrams, each file has `title`, `origin`, `shapes`, `edges` and `keep` (the edges inside frames). Edges keep `points` and `placed`.
- The export script isn't committed; `origin` says how the file was made.
- The crossing counter uses the sampled outlines of `tests/support.ts`. Because sampling is inexact, random-diagram checks skip lines that go less than 0.05 units deep.

## Architecture impact
- **System level:** no new apps, libraries, datasets, dependencies or variables. `components.json` stays as it is.
- **App level:** none.
- **ADRs:** [ADR-1006](../../architecture/adr/1006-give-algorithms-the-routes-around-them.md), which extends [ADR-1002](../../architecture/adr/1002-edge-layouter-as-plain-data-functions-with-a-registry.md). The new layouts follow [ADR-1003](../../architecture/adr/1003-expected-layouts-change-only-through-an-approve-command.md).
- **New languages:** none.

## Verification map
Test files are in `libs/edge-layouter/tests/` unless a path is given. "Improved" is `center-to-center-improved.test.ts`.

| Acceptance criterion | How it is verified |
|----------------------|--------------------|
| AC-1 | Improved: list order; `layouts/layouts.test.ts`: center-to-center unchanged; `apps/layout-tester/tests/app-shell/algorithm-menu.test.tsx` and `e2e/layout-button.spec.ts`: menu, mark, one undo step |
| FR-2 | `rules.test.ts`: no moved group would cross as little on its starting route (random and test diagrams, seeds 1069, 1137, 2507, 2546); Improved: the return within a round (rule 13) |
| FR-5 (a) | Improved: 4 units between ends rank above 5 units from shapes |
| FR-5 (b), (c) | Improved: 5 units from shapes rank above 12 units between ends, in the first search (tested without rounds) and in the rounds |
| AC-2, AC-4 | `rules.test.ts` (500 random diagrams and the stored test diagrams): both algorithms compared with the independent counter; crossings between edges also compared with the algorithm without its rounds |
| AC-3 | Improved: one case per outline, and a wall no line can pass |
| AC-5 | `ontologies.test.ts`: limits per level, and center-to-center's counts from the spec's table as a check of the counter |
| AC-6 | General rules on test and random diagrams; Improved: edge to the surrounding frame; `reroute.test.ts`: from a placed end to the frame, at least 10 units long although a shorter line would cross less |
| AC-7 | Improved: wide gap, and 4-unit gaps at several heights; a shape beyond either end of the line counts only if that end is closer than 5 units to its outline; shapes without width or height are not in the way |
| AC-8 | Improved: three edges to one side, with room (places 10 units apart, so neighbouring ones are too close) and without; a moved edge that crosses none any more still improves its ends (rule 11) |
| AC-9 | Improved: two equal ways, one with another edge, also without the rounds (rule 9, first search); two open ways of different length, the nearer one on either side |
| AC-10 | Improved: 2, 3 and 5 parallel edges in mixed directions; from a flat shape: a further way where they fit at the wanted distance (rule 9), and no lanes closer than 4 units although these would cross less (rule 8); from a tiny shape, where they start closer than 4 units, they still avoid a shape (rule 8); to a frame around the shape, they keep their order, whichever of the two comes first |
| AC-11 | `layouts/layouts.test.ts`: loops equal on `self-loops` and `overlapping`; Improved: a loop to the surrounding frame stays although a straight line would cross less (FR-7, idea Q20) |
| AC-12 | `libs/diagram-editor/tests/lay-out-all.test.ts`: placed ends inside and outside a frame |
| AC-13 | `reroute.test.ts`: one and two placed ends; with two, also where a line to the near side of a shape would cross less (rule 4); `libs/diagram-editor/tests/move.test.ts`: the same through a drag, other edges unchanged |
| AC-14 | Improved: a kept edge in `layoutEdges`, an edge of another shape in `rerouteEdges`; places 8 units apart, so the next one is too close |
| AC-15 | `layouts/layouts.test.ts`; approval in the idea's Q&A log |
| AC-16 | `speed.test.ts`: `layoutEdges` on the random diagrams 1 and 21 (the slowest of 1 to 40), and `rerouteEdges` for the shape with the most edges and for the slowest one (`s105` in 21); `apps/layout-tester/e2e/speed.spec.ts`: drag step with drawing, with the new algorithm chosen |
| AC-18 | `ontologies.test.ts`: the three edges to LAB |
| AC-19 | Improved: two edges that needn't cross, and two that must; the crossings are counted in the tests, independently of `src/` |
| AC-17 | `layouts/layouts.test.ts` and `rules.test.ts` with both algorithms |

## Risks and mitigations
- **A sampled search can miss a very narrow gap** (8 of 170 tries with 4-unit gaps) → the edge then keeps more crossings than necessary, but never more than center-to-center. "Fewest" in FR-3 means fewest among the places tried (accepted by the user, idea Q14).
- **500 ms is close in the first run** → measure in T6; if it is above 400 ms, use the fallback values. CI gets four times the limit, as in the existing speed test.
- **ACME v4.0 L4 sits exactly at its limit of 7** → `ontologies.test.ts` runs with every later change.
- **Existing tests expect one algorithm** (menu entries, number of pictures, rules about the centre line) → T1 and T4 adapt them; no expected center-to-center layout changes.
- **Bars of crossing grids depend on text width**, so counts in the browser can differ a little from the test data → the limits apply to the stored data.

- **Two rounds took 700 ms in the prototype** → solved by search rule 14 and by plain arithmetic in the innermost loops (idea Q21). The random diagrams 1 to 40 of this size take about 245 to 340 ms in the first run; the slowest is 21. Its slowest drag step, of `s105`, takes about 27 ms.
- **Little room on a side:** fewer crossings rank above the distance between ends, so ends may meet in one point where the alternative is a crossing.

## Out of scope for this plan
- All non-goals of the spec; a setting for the distances or the number of places.
