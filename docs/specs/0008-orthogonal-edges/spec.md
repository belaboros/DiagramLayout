# Spec 0008 · Orthogonal option for Layout Edges

- **Status:** draft
- **Scope:** system (libraries `edge-layouter` and `diagram-editor`, app `layout-tester`)
- **Idea:** [0008-orthogonal-edges](../../ideas/0008-orthogonal-edges.md)
- **Last updated:** 2026-12-22

## Problem
"Layout Edges" offers two algorithms, and both draw straight lines. Right-angled edges exist only as a result of "Layout Nodes" (spec 0007), which also moves the shapes. A user who likes the present places of the shapes can't get right-angled edges, and moving one shape after "Layout Nodes" turns its edges into straight, slanted lines again.

## Goals
- Right-angled edges with slightly rounded bends, while every shape stays where it is.
- Edges stay right-angled when a shape or an end of an edge is moved by hand.
- Edges go around other shapes and can be told apart.

## Non-goals
- Moving or resizing shapes; that is "Layout Nodes".
- Changing the two present algorithms, their approved layouts, or the algorithm chosen when the tester starts.
- The fewest possible crossings or bends in the whole diagram.
- Dragging single bends or stretches of an edge by hand.
- Laying out edges inside frames with "Layout Edges"; they stay as they are, as with the other algorithms.
- Publishing a release of the packages, or changing OntologyTools.

## Terms
The terms of [spec 0001](../0001-edge-layouter/spec.md#terms) and [spec 0002](../0002-center-to-center-improved/spec.md#terms) apply, including *crossed shape*, *placed end* and *edge inside a frame*. In addition:

- **Stretch**: the part of a route between two neighbouring points.
- **Free way**: a right-angled route between the two shapes of an edge that crosses no shape and keeps at least 5 units from every other shape.

## Users and scenarios
1. As an algorithm developer, I open a diagram, choose "Orthogonal" in "▾", and all edges outside frames become right-angled while the shapes stay.
2. As an algorithm developer, I press "Layout Nodes" and then drag a shape to a better place. Its edges follow and stay right-angled.
3. As a developer of another application, I pass the new algorithm's identifier to the library and get right-angled routes.

## Functional requirements
| ID   | Requirement | Priority (must/should/could) |
|------|-------------|------------------------------|
| FR-1 | **Third algorithm.** `edge-layouter` has an algorithm with the identifier `orthogonal` and the name "Orthogonal", listed third. The results of the other two don't change. Every host's list of algorithms shows it, as with spec 0002. | must |
| FR-2 | **Right angles.** Every stretch of every route is horizontal or vertical. The route starts and ends on the outlines of its shapes and doesn't run through them. | must |
| FR-3 | **Around shapes.** An edge crosses no shape if there is a free way. If there is none, it crosses as few shapes as the algorithm finds. | must |
| FR-4 | **Simple routes.** Among the routes that FR-3 allows, the algorithm prefers few bends, then few crossings with other edges, then a short route. | must |
| FR-5 | **Edges apart.** Stretches of different edges don't lie on top of each other where there is room beside them. The wanted distance between parallel stretches, and between ends on the same side of a shape, is 12 units; it shrinks where there is less room. This includes parallel edges between the same two shapes. | must |
| FR-6 | **Loops.** An edge from a shape to itself, or between shapes that overlap or touch, gets a visible right-angled loop. | must |
| FR-7 | **Rounded bends.** Bends are rounded with a radius of 8 units, or less where a stretch is too short, on the canvas, in Export SVG and in Copy for Draw.io. If the host offers "Layout Nodes" and its option Edges is set to sharp bends, "Orthogonal" uses sharp bends too. The other two algorithms keep sharp corners. | must |
| FR-8 | **Moving a shape.** While "Orthogonal" is the chosen algorithm, moving or resizing shapes re-routes their edges by the same rules and changes no others. Placed ends keep their places. Edges inside a frame that got their bend points from a file keep these, as today. | must |
| FR-9 | **Moving an end.** While "Orthogonal" is the chosen algorithm, moving an end of an edge by hand re-routes that edge so that it stays right-angled, with the end where the user put it. | must |
| FR-10 | **After Layout Nodes.** A successful "Layout Nodes" makes "Orthogonal" the chosen algorithm of "Layout Edges", without running it, so that edges stay right-angled when a shape is moved afterwards. The routes of "Layout Nodes" stay until then. | must |
| FR-11 | **One step.** Choosing "Orthogonal" or pressing "Layout Edges" with it is one step in the undo history. Like the other algorithms, it ignores placed ends and leaves edges inside frames as they are. | must |

## Apps and shared data affected
- **Library `edge-layouter`:** gets the algorithm, its tests and approved layouts. elkjs can't do this: its algorithms either move the shapes or don't give right-angled routes around them, and ELK's router for fixed shapes (Libavoid) isn't in elkjs 0.12.2 (idea Q1). The plan chooses between an algorithm of our own (recommended: synchronous, no dependency) and `libavoid-js` 0.5.0 (the same kind of router as WebAssembly, about 0.5 MB, LGPL-2.1-or-later, loaded asynchronously).
- **Library `diagram-editor`:** bend radius for routes of the new algorithm, moving an end, and the choice after "Layout Nodes".
- **App `layout-tester`:** gets the menu entry from the library; its tests expect three algorithms.
- **Library interface:** additive only. The plan decides how the editor learns that an algorithm wants rounded bends, with a root ADR.
- **Datasets and base environment:** none.

## Non-functional requirements
- **Speed:** as spec 0002: with 200 shapes and 300 edges, laying out all edges takes at most 500 ms, and one step of dragging a shape at most 50 ms, on the developer's computer.
- **Repeatable:** the same input always gives the same result.
- **Size:** both libraries stay within their size budgets.

## Acceptance criteria
- [ ] AC-1 (FR-1): Given the library, then its algorithms are "Center-to-center", "Center-to-center improved" and "Orthogonal", in this order, and all approved layouts of the first two are unchanged. The tester's "▾" shows the three, with "Center-to-center" marked at the start.
- [ ] AC-2 (FR-2): Given any test or random diagram, for each outline (rectangle, rounded rectangle, pill, ellipse, diamond), then every stretch is horizontal or vertical, both ends lie on the outlines, and no route runs through its own shapes.
- [ ] AC-3 (FR-3): Given a shape between two others, then the edge goes around it. Given any random diagram whose shapes are at least 24 units apart, then no edge crosses a shape.
- [ ] AC-4 (FR-3): Given each level of ACME B v2.0 and ACME v4.0, then the number of crossed shapes is at most the limit that the plan sets from a first measurement, and never higher than with "Center-to-center improved".
- [ ] AC-5 (FR-4): Given two shapes that face each other with nothing between them, then the edge is one straight stretch. Given two shapes placed diagonally with nothing around them, then it has at most two bends.
- [ ] AC-6 (FR-5): Given 2, 3 and 5 edges between the same two shapes, and three edges from different shapes to one side of a shape, each with enough room, then no stretches lie on top of each other, and parallel stretches and ends are at least 12 units apart (within 1 unit).
- [ ] AC-7 (FR-6): Given the test diagrams with self-loops and overlapping shapes, then each loop is right-angled and visible outside its shapes.
- [ ] AC-8 (FR-7): Given a route with bends, then the canvas and the exported SVG draw arcs of radius 8 at long stretches, and the draw.io copy marks the edge as rounded. With sharp bends chosen in "Layout Nodes", none of them does. After choosing another algorithm, no edge outside a frame is rounded.
- [ ] AC-9 (FR-8): Given "Orthogonal" and a shape that is dragged, then its edges are right-angled at every step, placed ends keep their relative places, and edges of other shapes don't change.
- [ ] AC-10 (FR-9): Given "Orthogonal" and an end dragged to another side of its shape, then the edge is right-angled and the end is where it was dropped.
- [ ] AC-11 (FR-10): Given "Layout Nodes", then "Orthogonal" is marked in the menu and the routes are those of ELK. When a shape is then dragged, its edges are right-angled. Given a failed or dropped layout, then the choice is unchanged.
- [ ] AC-12 (FR-11): Given a diagram with placed ends and edges inside frames, when "Orthogonal" is chosen, then edges inside frames are unchanged, no other edge has a placed end, and one Undo restores the diagram.
- [ ] AC-13 (Speed, Repeatable): Given 200 shapes and 300 edges, then the two time limits hold, two layouts are identical and the input is unchanged.
- [ ] AC-14 (FR-2 to FR-6): Given a changed result for a test diagram, then the layout test fails and names it. The user approved the stored layouts from pictures.
- [ ] AC-15 (Size): the size checks of both libraries pass.

## Edge cases and failure modes
- **Shapes so close together that there is no free way:** the edge still gets a right-angled route, closer than 5 units to a shape or through one; no message is shown.
- **Very dense diagrams:** parallel stretches move closer together than 12 units, and can touch where there is no room at all.
- **An edge jumps to another way** while a shape is dragged, when a better one appears; accepted as in spec 0002.
- **A moved shape lands on an edge of other shapes:** that edge stays until the next "Layout Edges".
- **Ends placed by hand on a side that faces away:** the route leaves the shape on that side and goes around it.

## Open questions
- Should "Layout Nodes" make "Orthogonal" the chosen algorithm (FR-10)? Drafted as yes; otherwise the user has to choose it first, which re-routes all edges.
