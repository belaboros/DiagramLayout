# Spec 0007 · Layout Nodes button

- **Status:** draft
- **Scope:** system (library `diagram-editor`, app `layout-tester`, and the code that runs ELK)
- **Idea:** [0007-layout-nodes](../../ideas/0007-layout-nodes.md)
- **Last updated:** 2026-12-22

## Problem
`layout-tester` can only route edges; the shapes stay where the file puts them. A diagram whose shapes are badly placed has to be rearranged by hand, one shape at a time. The user wants one button that arranges the shapes in layers (Sugiyama style, with elkjs) and routes the edges to match.

## Goals
- One click arranges the whole diagram, shapes and edges, with good defaults.
- The user controls the direction, the look of the bends, and whether the content of frames and grids may change.
- Applications that already embed the published packages see no change unless they ask for the new button.

## Non-goals
- Laying out only the selected shapes, or keeping single shapes where they are.
- Other ELK algorithms, or settings for the spacing.
- Keeping right-angled routes when a shape is moved by hand afterwards. Moving a shape routes its edges with the algorithm of "Layout Edges", as today.
- Rounded bends for edges read from draw.io files; they are drawn as today.
- Publishing a release of the packages, or changing OntologyTools.

## Terms
Frame, crossing grid, bar and edge inside a frame are as in [spec 0001](../0001-edge-layouter/spec.md#terms). In this spec a draw.io **container** is treated like a frame.

## Users and scenarios
1. As an algorithm developer, I want to arrange a badly placed diagram with one click, so that I can judge edge layouts on a readable diagram.
2. As an algorithm developer, I want to keep the arrangement I made inside a frame while the rest is laid out, so that my work by hand is not lost.
3. As a developer of an application that embeds `diagram-editor`, I want nothing to change when I upgrade, so that I decide myself whether to offer the button.

## Functional requirements
| ID   | Requirement | Priority (must/should/could) |
|------|-------------|------------------------------|
| FR-1 | **Button.** The tester's toolbar has a button "Layout Nodes" between "Open…" and "Layout Edges". It is disabled while the diagram has no shapes. | must |
| FR-2 | **Layered layout.** The button places all shapes with ELK's layered algorithm and gives the edges the routes ELK computes. It uses the defaults below and ignores the selection. | must |
| FR-3 | **Options.** A "▾" button at the right side of "Layout Nodes" opens a menu with the four groups Direction, Edges, Frame content and Grid content. Each shows its current choice. Choosing an option only sets it and leaves the menu open; "Layout Nodes" applies it. The choices stay until the page is closed. | must |
| FR-4 | **Direction:** Automatic (default), Down, Right, Up, Left. Automatic is Right if the diagram pane is more than 1.7 times as wide as high, else Down. | must |
| FR-5 | **Edges:** right-angled routes with rounded bends (default), or with sharp bends. A rounded bend has a radius of 8 units, or less where a stretch is too short for it. The canvas, Export SVG and Copy for Draw.io all show the same bends. | must |
| FR-6 | **Frame content: do not change** (default). A frame moves as a whole: its size, the places of its members relative to it, and the edges inside it stay as they are. | must |
| FR-7 | **Frame content: re-layout.** The members of every frame are laid out too, with the edges inside it. The frame gets the size its members, padding and label need. | must |
| FR-8 | **Grid content: do not change** (default). A grid moves as a whole and keeps its size and the order of its bars. | must |
| FR-9 | **Grid content: re-layout.** The grid gets its smallest size with evenly spread bars, and its columns and its rows are each put in the order that makes the edges to them cross least. A bar never changes from column to row, and headings and dots stay with their bars. | must |
| FR-10 | **The two options are independent.** A grid in a frame that is re-laid out moves as a whole if grids don't change. Everything in a frame that doesn't change stays, grids included. | must |
| FR-11 | **Edges to members.** An edge that ends at a shape inside a frame or grid still ends at that shape. Edges with ends placed by hand get automatic ends, as with "Layout Edges"; edges that stay as they are keep theirs. | must |
| FR-12 | **Labels.** The layout leaves room for edge labels and puts each label at its place on the new route. | must |
| FR-13 | **One step.** The layout is one step in the undo history. Afterwards the whole diagram is fitted into the pane. | must |
| FR-14 | **Failure.** If ELK fails, the diagram stays as it is and a message says so. If the diagram was changed or another one opened while ELK was working, its result is dropped. | must |
| FR-15 | **Opt-in for hosts.** `diagram-editor` shows the button only if its host enables it. Without that, its items, menus, shortcuts, events and allowed host ids are the same as in 0.2.0, and elkjs is not loaded. With it, menu-bar mode has "Layout Nodes" and its options in the Layout menu. | must |

### Defaults from the prototype
Algorithm `layered`; ELK's default node placement (Brandes-Köpf) and right-angled edge routing. Spacing: shape to shape 28, between layers 46, edge to edge 16, edge to shape 18 (both also between layers), edge to label 11. The shapes keep their sizes.

## Apps and shared data affected
- **Library `diagram-editor`:** the opt-in item with its option menu, and an optional bend radius in the look of an edge, used by the canvas, the SVG export and the draw.io copy. Additive only.
- **ELK:** elkjs 0.12.2 (EPL-2.0 or GPL-3.0-or-later; about 1.6 MB minified) becomes a dependency. The plan decides, with a root ADR, which package holds it, so that hosts that don't enable the button don't download it.
- **App `layout-tester`:** enables the button and shows the failure message.
- **Library `edge-layouter`:** not touched.
- **Datasets:** none. No base environment variables.

## Non-functional requirements
- **Speed:** 100 shapes and 150 edges are laid out in less than 2 seconds in Chromium on a developer laptop.
- **Repeatable:** the same diagram with the same options gives the same result.
- **Accessibility:** both buttons and all options can be used with the keyboard and have accessible names; the current choices are exposed as checked.
- **Size:** `diagram-editor` stays within its size budget without elkjs.

## Acceptance criteria
- [ ] AC-1 (FR-1): Given the tester, then its toolbar starts with "Open…", "Layout Nodes", its "▾" and "Layout Edges". With an empty diagram "Layout Nodes" is disabled.
- [ ] AC-2 (FR-2): Given a chain A → B → C with overlapping shapes and direction Down, when laid out, then no shapes overlap, B is below A, C is below B, and at least 46 units are between the layers.
- [ ] AC-3 (FR-2, FR-5): Given a diagram without frames, when laid out, then every stretch of every edge is horizontal or vertical, and every edge starts and ends on the outline of its shapes.
- [ ] AC-4 (FR-3): Given the open menu, when an option is chosen, then it is checked, the menu stays open and the diagram is unchanged. "Layout Nodes" then uses it.
- [ ] AC-5 (FR-4): Given A → B, then B is below, right of, above or left of A for Down, Right, Up and Left. With Automatic, B is right of A in a pane of 1800 × 1000 and below A in one of 1600 × 1000.
- [ ] AC-6 (FR-5): Given rounded bends, then the canvas and the exported SVG draw an arc of radius 8 at a bend with long stretches and a smaller one at a short stretch, and the draw.io copy marks the edge as rounded. With sharp bends none of them does.
- [ ] AC-7 (FR-6, FR-8): Given a frame with members and inner edges and a grid, and the default options, when laid out, then their sizes, the relative places of everything in them, and the inner routes are unchanged.
- [ ] AC-8 (FR-7): Given a frame with overlapping members and "re-layout", then its members don't overlap and all lie inside the frame's padding.
- [ ] AC-9 (FR-9): Given a grid whose rows are linked to shapes in the opposite order, and "re-layout", then the edges to the rows no longer cross, the grid has its smallest size, and its set of columns, set of rows and dots per pair are the same.
- [ ] AC-10 (FR-10): Given a grid inside a frame, then each of the four combinations of the two options behaves as FR-10 says.
- [ ] AC-11 (FR-11): Given an edge from an outer shape to a member of an unchanged frame, when laid out, then it ends on the outline of that member.
- [ ] AC-12 (FR-12): Given labelled edges between two layers, when laid out, then no label overlaps a shape or another label.
- [ ] AC-13 (FR-13): Given a layout, then one Undo restores the diagram exactly, and after the layout all of the diagram is visible.
- [ ] AC-14 (FR-14): Given an ELK that fails, then the diagram is unchanged and a message is shown. Given an edit while ELK works, then the edit stays and the result is dropped.
- [ ] AC-15 (FR-15): Given a host that doesn't enable the button, then the existing tests of the library's items and menus pass unchanged and a bundle of the host contains no elkjs. Given a host with the button in menu-bar mode, then the Layout menu holds it and its options.
- [ ] AC-16 (Speed, Repeatable): Given a generated diagram of 100 shapes and 150 edges, then two layouts are equal and each takes less than 2 seconds in Chromium.
- [ ] AC-17 (Accessibility): Given only the keyboard, then an option can be chosen and the layout run.
- [ ] AC-18 (Size): `npm run check:size -w libs/diagram-editor` passes.

## Edge cases and failure modes
- **Edges into an unchanged frame:** ELK sees the frame as one block, so the part of the edge inside the frame can cross other members.
- **Loops, parallel edges, cycles and unconnected shapes:** all are laid out; unconnected parts are placed beside each other.
- **Containers from draw.io** have no stored padding; when re-laid out they keep the margins around their members.
- **A shape moved by hand after the layout:** its edges are routed by the algorithm of "Layout Edges" and lose their right angles (see Non-goals).

## Open questions
- **Grid content, re-layout (FR-9):** may the layout change the order of columns and rows, or only the size of the grid? The draft reorders them, because a grid's bars have no other freedom; the order can carry meaning, which is why "do not change" is the default.
