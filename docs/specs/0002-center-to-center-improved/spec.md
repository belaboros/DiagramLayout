# Spec 0002 · Center-to-center improved edge layouter

- **Status:** implemented
- **Scope:** system (library `edge-layouter`)
- **Idea:** [0002-center-to-center-improved](../../ideas/0002-center-to-center-improved.md)
- **Last updated:** 2026-12-20

## Problem
"Center-to-center" draws every edge on the line between the centres of its two shapes and ignores the shapes in between. In real ontology diagrams, edges therefore run through shapes they have nothing to do with, and the reader can't tell which shapes are connected. The user could avoid most of these crossings by moving some ends along the outlines of their shapes ([screenshot](../../ideas/img/0002-hand-adjusted-ends.jpg)), but by hand, and "Layout Edges" undoes that work.

A rough sketch that only moves ends, tried on the ontologies in the repo, shows what is possible:

| Crossed shapes, summed over all edges outside frames | L1 | L2 | L3 | L4 |
|---|---|---|---|---|
| ACME B v2.0, center-to-center | 3 | 8 | 11 | 18 |
| ACME B v2.0, ends moved | 0 | 0 | 0 | 0 |
| ACME v4.0, center-to-center | 0 | 0 | 3 | 15 |
| ACME v4.0, ends moved | 0 | 0 | 1 | 7 |

Moving ends only to avoid shapes can also make edges cross each other needlessly: in ACME B v2.0 L4, the three edges that reach LAB from the left then cross each other, which they don't with center-to-center (idea Q15).

## Goals
- Edges cross as few other shapes as straight lines allow, without work by hand.
- Edges don't cross each other where moving their ends avoids it.
- The result stays recognisable: an edge moves only if it then crosses fewer shapes or fewer edges.
- The user can compare the new algorithm with the old one in the tester.

## Non-goals
- Bend points. An edge that can't avoid every shape with a straight line keeps some crossings (idea Q3).
- Changing "Center-to-center", its approved layouts, or the algorithm chosen when the tester starts (idea Q1).
- The fewest possible crossings between edges in the whole diagram. Edges move one after the other, and some crossings that only a joint move could remove stay.
- Re-drawing edges of other shapes while a shape is dragged (idea Q8).
- Reproducing the hand-made layout of the screenshot exactly (idea Q11).
- Avoiding edge labels, and moving shapes.

## Users and scenarios
1. As an algorithm developer, I open an ontology layout, choose "Center-to-center improved" in "▾", and edges that ran through other shapes now pass beside them. With Undo and Redo I compare this with the previous layout.
2. As an algorithm developer, I drag a shape, and its edges keep avoiding the other shapes while I drag.
3. As a developer of another application, I pass the new algorithm's identifier to the library and get better routes without any other change.

## Terms
The terms of [spec 0001](../0001-edge-layouter/spec.md#terms) apply: shape, frame, edge inside a frame, end, placed end, automatic end, outline, parallel edges. In addition:

- **Crossed shape**: a shape whose inside the edge's line passes through. Touching the outline is not crossing. Every kind of shape counts: plain shapes, frames, containers, grids, grid bars and headings. An edge never crosses its own two shapes, a shape that completely contains one of them, or a shape that lies completely inside one of them. One exception: if one of its two shapes contains the other, the other shapes inside the outer one do count (idea Q13). "Contains" is judged by position and size (idea Q2).
- **Number of crossed shapes**: each shape counts once per edge, so an edge through a frame and two shapes in it crosses three.
- **Crossed edge**: another edge whose line the edge's line passes through between their ends. Meeting in a common end is not crossing. Edges inside frames count too, though they don't move.
- **Group**: all parallel edges between the same two shapes that are laid out together. A single edge is a group of one. Its number of crossed shapes is the sum over its edges.
- **Starting route**: the route that center-to-center gives to the edge, with parallel edges spread.

## Functional requirements
| ID | Requirement | Priority |
|----|-------------|----------|
| FR-1 | The library has a further algorithm with the identifier `center-to-center-improved` and the name "Center-to-center improved". It is listed after "Center-to-center", whose results don't change. | must |
| FR-2 | A group keeps its starting route exactly, unless another place crosses fewer shapes, or equally many shapes and fewer other edges. | must |
| FR-3 | If a group crosses shapes on its starting route, its ends move along the outlines of their own shapes, on any side, to where the group crosses the fewest shapes. Among these places it takes the one that crosses the fewest other edges. A group that crosses no shape, or can't avoid one, also moves if it then crosses fewer other edges and no more shapes. The search is limited to keep it fast, so in rare cases a crossing between edges can remain although moving one group alone would avoid it, and a very narrow gap between shapes (about 4 units) can be missed although a line fits through it. | must |
| FR-4 | A moved edge is still one straight segment from outline to outline. Between its ends it doesn't run through either of its own shapes; if one of them contains the other, it runs between the two outlines and is at least 10 units long. | must |
| FR-5 | Among places with equally few crossed shapes and crossed edges, the algorithm prefers, in this order: (a) its ends are at least 4 units away from the ends of other edges on the same shape, so that arrowheads don't cover each other; (b) the line stays at least 5 units away from other shapes; (c) its ends are at least 12 units away from those other ends; (d) its ends are nearer to those of the starting route. A preference that can't be met never prevents avoiding a shape or an edge. The search is limited to keep it fast, so in rare cases a place that meets (a) or (c) better is missed. | must |
| FR-6 | Parallel edges move as one group: they stay parallel and evenly spaced, at the wanted distance or closer where a shape is too small (spec 0001, FR-4). | must |
| FR-7 | Loops (an edge from a shape to itself, between shapes that overlap or touch, or between a shape and the frame around it if the shape is too close to the border for a straight line) are the same as with center-to-center. | must |
| FR-8 | **Laying out all edges** ignores placed ends, so it may move any edge, also one the user changed by hand (idea Q9). Edges the caller names as fixed stay unchanged; in the tester these are the edges inside a frame, as before. | must |
| FR-9 | **Re-routing the edges of given shapes** (dragging in the tester) uses the same rules for these edges and changes no others. A placed end keeps its place. If the other end is automatic, it moves where that makes the edge cross fewer shapes, or equally many shapes and fewer edges; otherwise it aims as in spec 0001, FR-6. An edge with two placed ends keeps both. | must |
| FR-10 | Other edges and their ends, including fixed ones, are taken into account for crossed edges and for FR-5 (a) and (c) wherever their routes are known. | should |
| FR-11 | The automatic layout tests of spec 0001 (FR-29 to FR-32) also cover the new algorithm. All levels of both ACME ontologies are checked against the limits in the table above, and ACME B v2.0 L4, the diagram of the screenshot, joins the test diagrams with pictures. | must |

## Apps and shared data affected
- **Library `edge-layouter`:** gets the algorithm and its tests. Its README names it.
- **Library `diagram-editor`, app `layout-tester`:** no change in behaviour is specified besides the new menu entry, which comes from the library. Their tests may need to expect two algorithms.
- **Library interface:** an algorithm receives only the edges it has to route, without the routes of the others, and edges with a placed end don't reach it at all. FR-9 and FR-10 need more than that. `/plan` decides how, and records a change of the interface in a root ADR. Existing callers must keep working.
- **Datasets and base environment:** none.

## Non-functional requirements
- **Speed:** with 200 shapes and 300 edges, laying out all edges takes at most 500 ms, and one step of dragging a shape at most 50 ms, on the developer's computer (idea Q10).
- **Repeatable:** the same input always gives the same result.

## Acceptance criteria
"Within 1 unit" allows for rounding.

- [x] AC-1 (FR-1): Given the library, when its algorithms are listed, then "Center-to-center" comes first and "Center-to-center improved" second. All approved center-to-center layouts are unchanged. In the tester, "▾" shows both, "Center-to-center" is marked at the start, and choosing the new one lays out the edges in one undo step.
- [x] AC-2 (FR-2): Given a test or random diagram in which no edge crosses a shape or another edge center-to-center, then all routes are exactly those of center-to-center.
- [x] AC-3 (FR-3): Given two shapes with a third one between them that a line between other places of their outlines can pass, for each outline (rectangle, rounded rectangle, pill, ellipse, diamond), then the edge crosses no shape. Given a third shape that no straight line can pass, then the edge keeps its starting route.
- [x] AC-4 (FR-3): Given any test or random diagram, then no group crosses more shapes than with center-to-center, and the number of edge crossings is not higher than if ends moved only to avoid shapes.
- [x] AC-5 (FR-3, FR-11): Given each level of ACME B v2.0 and ACME v4.0, when all edges outside frames are laid out, then the number of crossed shapes is at most 0, 0, 0, 0 and 0, 0, 1, 7, and the number of crossings between edges at most 0, 0, 3, 17 and 0, 0, 48, 68 (center-to-center: 0, 2, 7, 20 and 0, 1, 61, 77).
- [x] AC-6 (FR-4): Given any test or random diagram, then each moved edge has exactly two points, each on the outline of its shape, and doesn't run through its own shapes. Given an edge from a shape to the frame around it with another member in the way, then the edge avoids that member and is at least 10 units long.
- [x] AC-7 (FR-5b): Given a gap wide enough for 5 units on both sides, then the moved edge keeps at least 5 units from every other shape. Given a gap of 4 units as the only way through, then the edge still uses it.
- [x] AC-8 (FR-5a, c): Given three edges from different shapes that must all move to the same side of one shape with enough room, then their ends there are at least 12 units apart. Given too little room, then they still avoid the shapes.
- [x] AC-9 (FR-3, FR-5d): Given two ways around a shape, where one crosses another edge, then the edge takes the other way. Given no such difference, then it takes the way nearer to its starting route.
- [x] AC-10 (FR-6): Given 2, 3 and 5 parallel edges in mixed directions, at least one of which crosses a shape that the group can avoid, then none crosses it, and the lines are parallel and evenly spaced by at most 12 units (within 1 unit).
- [x] AC-11 (FR-7): Given the test diagrams with self-loops and overlapping shapes, then their loops equal those of center-to-center.
- [x] AC-12 (FR-8): Given an ontology layout with placed ends inside and outside frames, when "Layout Edges" runs with the new algorithm, then edges inside frames are unchanged and no other edge has a placed end.
- [x] AC-13 (FR-9): Given an edge with one placed end, when a shape is dragged so that the edge would cross a third shape, then the placed end keeps its relative place and the free end moves so that the edge avoids the shape, if a place for that exists. With both ends placed, both keep their places. Edges of shapes that weren't dragged don't change.
- [x] AC-14 (FR-10): Given a fixed edge whose end lies where a moved edge would otherwise end, with room beside it, then the moved end is at least 12 units away from it.
- [x] AC-15 (FR-11): Given a changed result for one test diagram, then the layout test fails and names the diagram and the edges. The stored layouts of the new algorithm, including ACME B v2.0 L4, were approved by the user from pictures.
- [x] AC-16 (speed): Given 200 shapes and 300 edges, then laying out takes at most 500 ms, and one drag step of a shape at most 50 ms.
- [x] AC-18 (FR-3, FR-5a): Given ACME B v2.0 L4, then the edges to LAB from CollectiveLabBudget, EngineerLabBudget and PlatformResource cross no shape and not each other, and their ends on LAB are at least 4 units apart.
- [x] AC-19 (FR-3): Given two edges that cross each other but no shape, where moving an end along its shape avoids that, then they don't cross. Given two edges that cross wherever their ends are, then both keep their starting routes.
- [x] AC-17 (repeatable): Given any test diagram, when it is laid out twice, then the results are identical and the input is unchanged.

## Edge cases and failure modes
- **An edge can't avoid every shape:** it stays straight where it crosses the fewest; no message is shown.
- **Dragging makes an end jump** to another side when a better place appears. This is accepted (idea Q8).
- **A shape is dragged onto another shape's edge:** that edge stays as it is until the next "Layout Edges" (idea Q8).
- **Result of dragging versus "Layout Edges":** the two may differ, because dragging re-draws only some edges and keeps placed ends.
- **Moved edges may cross more edges than center-to-center:** avoiding shapes comes first (idea Q4).
- **A shape lies partly over an end's own shape:** it counts as any other shape; only complete containment is exempt.
- **A shape without width or height** has no inside, so it is never crossed.
- **Invalid input:** the same errors as for every algorithm (spec 0001, FR-7).

## Open questions
None.
