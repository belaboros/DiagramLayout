# Spec 0001 · EdgeLayouter library and LayoutTester application

- **Status:** implemented
- **Scope:** system (library `edge-layouter`, library `diagram-editor`, app `layout-tester`)
- **Idea:** [0001-edge-layouter](../../ideas/0001-edge-layouter.md)
- **Last updated:** 2026-12-17

## Problem
Someone who draws trees, graphs or ontologies spends much time on making the arrows readable. The ontology diagram editor in [OntologyTools](https://github.com/belaboros/OntologyTools/tree/main/apps/ontology-diagram-editor) can draw and move arrows, but its routing code is tied to that editor: no other application can use it, and there is no place to try out a new layout algorithm on different diagrams and compare the results.

## Goals
- Any TypeScript application can lay out the edges of a diagram with one library.
- A developer can open a real diagram, apply an edge layout, adjust it by hand and judge the result.
- A change to an algorithm that changes a known layout is noticed by an automatic test.
- Adding the next algorithm does not require changes to the tester.

## Non-goals
- Edge layouts other than center-to-center (idea Q8). Each gets its own idea.
- Placing the shapes automatically; the "Auto-layout" button of the old editor is not brought over.
- Saving to disk, "Save as", and saving a diagram as a test case (idea Q6; postponed to a later version).
- Adding, deleting or reconnecting shapes and edges (idea Q7).
- Converting shapes to frames or grids, switching visibility levels, the source pane and the details panel of the old editor (idea Q7, Q16).
- Returning draw.io styles and data that the tester doesn't understand (idea Q9).
- Publishing to npm (idea Q14).
- Changing OntologyTools or sharing code with it (idea Q16). The code is copied once.

## Users and scenarios
1. As an algorithm developer, I open an ontology layout, press "Layout Edges" and see at once whether the result is better than before; with Undo and Redo I compare the two.
2. As an algorithm developer, I paste a diagram from draw.io, lay out its edges, move a few shapes and copy the result back to draw.io.
3. As an algorithm developer, I move an edge's end to another side of its shape, and it stays there while I move shapes.
4. As an algorithm developer, I change an algorithm and the tests show me which known diagrams now look different.
5. As a developer of another application, I install the library, pass it shapes and edges, and get the routes back.

## Terms
- **Shape**: anything an edge can attach to, including frames, crossing grids and draw.io containers.
- **Frame**: a shape of an ontology layout file that has other shapes as members. A **crossing grid** counts as a frame, and its bars and headings as its members.
- **Edge inside a frame**: an edge whose source and target are both members of the same frame, directly or through nested frames. An edge that crosses a frame's border, or that attaches to the frame itself, is not inside that frame. Draw.io containers are not frames (idea Q13).
- **End**: the point where an edge touches its source or target shape. A **placed end** is one the user dragged to a point, or one that the opened file stores as fixed. Every other end is **automatic**.
- **Outline**: the drawn border of a shape, for example the curve of an ellipse, not the box around it.
- **Parallel edges**: edges that connect the same two shapes, in either direction.

## Functional requirements

### Library `edge-layouter`
| ID | Requirement | Priority |
|----|-------------|----------|
| FR-1 | Given shapes (position, size, outline), edges and the name of an algorithm, the library returns a route for every edge. The same input always gives the same result, and the input is not changed. The caller can name edges that must stay as they are; their routes come back unchanged. | must |
| FR-2 | The library lists its algorithms, each with an identifier and a name to show to users. | must |
| FR-3 | **Center-to-center.** An edge is one straight segment on the line between the centres of its two shapes, drawn only from the outline of the source to the outline of the target. Other shapes in the way are ignored. Existing bend points are removed. | must |
| FR-4 | **Parallel edges** are drawn side by side: parallel to the centre line, evenly spaced and symmetrical around it, in a stable order. The default distance is 12 units; the caller can change it. It shrinks where needed, so that every line still touches both shapes. | must |
| FR-5 | **Special cases** still give a visible route: an edge from a shape to itself is a loop beside the shape; an edge between a shape and a frame or container around it runs from the shape outward, along the line through both centres, to the border; an edge between two shapes that overlap or touch is a loop beside them. | must |
| FR-6 | The library can also re-route only the edges of given shapes, and respects placed ends: a placed end keeps its relative position on the outline, and the automatic end aims from its shape's centre at the placed end. An edge with a placed end does not take part in the spreading of parallel edges. It stays straight even if its shapes overlap; only an edge from a shape to itself, or one that would be shorter than 10 units between overlapping shapes, is a loop from the placed end (idea Q23). | must |
| FR-7 | Invalid input (unknown algorithm, an edge to a missing shape, a size or position that is not a finite number, the same identifier twice) gives an error that names the element. No partial result is returned. | must |
| FR-8 | The library works in browsers and in Node, without the tester, the editor library or a user interface, and can be built into an installable package file with type definitions. Its README shows how to install and call it. | must |

### Library `diagram-editor`
| ID | Requirement | Priority |
|----|-------------|----------|
| FR-9 | It contains the drawing and editing of diagrams extracted from the ontology diagram editor: showing shapes, frames, crossing grids, edges and labels; selecting; dragging; zoom and pan; undo and redo; and copying for draw.io. An application can embed it without the tester's toolbar, files or server. | must |

### App `layout-tester`: input
| ID | Requirement | Priority |
|----|-------------|----------|
| FR-10 | The user starts the tester on their own computer with a start folder and uses it in the browser. A file browser shows the folders, draw.io files (`.drawio`, `.xml`) and ontology layout files (`*.owl.ttl.L1.json` to `L4.json`) under that folder. | must |
| FR-11 | **Ontology layout file.** Opening one shows its shapes, frames, crossing grids, edges and label positions as stored, for format versions 1 to 7. The line shape and Auto-layout-2 settings of version 7 are ignored. Names, kinds and colours come from the `.ttl` with the same base name in the same folder, and look as in the ontology diagram editor. | must |
| FR-33 | **Frame members.** A layout file lists only the frame members and grid settings that its own level adds. Opening level 3, for example, therefore also reads the level 1 and 2 files with the same base name in the same folder, only for these. If such a file is missing, can't be read, or is too old to list members (versions 1 and 2), the frame is shown without those members, and a message names the frames concerned. | must |
| FR-12 | If that `.ttl` is missing or can't be parsed, the diagram still opens: names come from the last part of the identifiers, the look is neutral, and a message says why. An element that is in the layout file but not in the `.ttl` is shown the same way. Elements that are only in the `.ttl` are not shown. | must |
| FR-13 | **Draw.io file.** Opening one shows rectangles, rounded rectangles, pills, ellipses, diamonds and containers, and edges with their bend points, arrowheads, dashes and labels, in their own colours. Any other shape is shown as a plain box with its text. Compressed and uncompressed files are supported. If the file has several pages, the user chooses one. | must |
| FR-14 | **Paste.** With Cmd/Ctrl+V the user pastes shapes copied in draw.io, or the XML text of a draw.io diagram. The pasted content replaces the open diagram. | must |
| FR-15 | A draw.io edge without an end on one side can't be laid out. It is left out, and a message says how many edges were left out. | must |
| FR-16 | If a file or the pasted text can't be read, a message says why, and the open diagram stays as it was. | must |
| FR-17 | Opening a diagram does not lay out its edges. | must |

### App `layout-tester`: layout and editing
| ID | Requirement | Priority |
|----|-------------|----------|
| FR-18 | **"Layout Edges"** lays out all edges of the diagram with the chosen algorithm, whatever is selected. Edges inside a frame stay exactly as they are. All placed ends of the edges it lays out become automatic. Labels keep their offset from the middle of their edge. | must |
| FR-19 | **"▾"** next to the button opens the list of algorithms, taken from the library (FR-2), with the chosen one marked. Choosing an algorithm makes it the chosen one and lays out the edges at once. | must |
| FR-20 | **Moving shapes.** The user can drag one shape or a selection. During the drag, the edges of the moved shapes are re-drawn with the chosen algorithm; existing bend points of these edges are removed and placed ends stay placed (FR-6). Edges of other shapes don't change. | must |
| FR-21 | Exceptions to FR-20: an edge whose two shapes move together moves along unchanged. An edge inside a frame keeps its bend points, and only its ends follow the shapes. Parallel edges inside a frame that have neither bend points nor placed ends are spread as in FR-4 (idea Q27). | must |
| FR-22 | Moving a frame or container moves everything in it. Resizing a frame re-draws the edges attached to the frame itself as in FR-20. A frame of an ontology layout grows when a member is dragged over its border, so that the member stays inside; this counts as resizing it. Draw.io containers don't grow. | must |
| FR-23 | **Moving an end.** When an edge is selected, each end has a handle. Dragging it moves that end along the outline of its own shape, on all sides, and makes it a placed end. It snaps to the middle and quarter points of a side; holding Alt turns that off. The other end stays where it is, and the edge stays connected to the same shapes. This also works for edges inside a frame. | must |
| FR-24 | The user can drag an edge's label. | should |
| FR-25 | **Undo** and **Redo** cover every change to the layout; one drag, or one "Layout Edges", is one step. Escape cancels a drag. Opening or pasting a diagram starts a new history. | must |
| FR-26 | The buttons **Fit**, **+** and **−** change the view as in the ontology diagram editor and are not undo steps. | must |
| FR-27 | **"Copy for Draw.io"** puts the selected shapes and the edges between them, or the whole diagram if nothing is selected, on the clipboard. Pasted in draw.io, they are normal shapes and connected edges with the same positions, sizes, outlines, colours, texts, bend points and ends. A message says how many were copied. If only an edge is selected, or there is no diagram, nothing is copied and a message says why. | must |
| FR-28 | The tester never changes a file. | must |

### Automatic layout tests
| ID | Requirement | Priority |
|----|-------------|----------|
| FR-29 | The repo holds a set of test diagrams, each with an expected layout per algorithm: at least a tree, a wide org chart, a graph with a cycle, a dense graph, parallel edges, a self-loop, overlapping shapes, every outline of FR-13, nested containers, and ontology layouts with frames and with a crossing grid. | must |
| FR-30 | A test lays out each diagram and compares it with the expected layout. A difference fails the test and names the diagram and the edges. | must |
| FR-31 | One command draws each diagram with its expected layout as a picture, with the old one beside it if it changed. A new or changed expected layout counts only after the user has approved the picture. An expected layout is never replaced by a normal test run. | must |
| FR-32 | General rules are checked on every test diagram and on generated random diagrams, for example: each end lies on its shape's outline, and the line of a single edge passes through both centres. | must |

## Apps and shared data affected
- **New library `edge-layouter`:** depends on nothing in this repo.
- **New library `diagram-editor`:** may use `edge-layouter`. It has only one user at first; [libs/README.md](../../../libs/README.md) advises against that, but the user chose it (idea Q1). `/plan` records this in a root ADR.
- **New app `layout-tester`:** uses both libraries.
- **Datasets:** none. The tester only reads files the user picks. The ontology layout format belongs to OntologyTools; the tester reads versions 1 to 7 and does not write it.
- **Base environment:** no change. The tester's own settings (port, start folder) go into its `.env.example`.
- **Languages:** TypeScript is not registered yet; `/add-language` comes first.

## Non-functional requirements
- **Speed:** with 200 shapes and 300 edges, laying out all edges takes at most 100 ms, and dragging a shape stays smooth (at most 50 ms per step) on the developer's computer.
- **Privacy:** the tester's server accepts connections only from the same computer and gives access only to files under the start folder, also through symbolic links. Nothing is sent to the internet.
- **Safety:** text and markup from opened or pasted diagrams is never run as code or loaded from the internet.
- **Browsers:** current Chrome and Safari on macOS.
- **Licence:** copied code keeps its origin recorded. Both repos use Apache 2.0.

## Acceptance criteria
"Within 1 unit" allows for rounding.

### Library
- [x] AC-1 (FR-1): Given any test diagram, when it is laid out twice, then the results are identical and the input is unchanged. Given edges named as fixed, then their routes are unchanged.
- [x] AC-2 (FR-2, FR-19): Given a second algorithm registered in the library by a test, when the tester starts, then "▾" lists both names without a change to the tester's code.
- [x] AC-3 (FR-3): Given two separate shapes of each outline in FR-13 and one edge with bend points, when it is laid out, then the route has exactly two points, each on the drawn outline, and its line passes through both centres (within 1 unit). A third shape between them changes nothing.
- [x] AC-4 (FR-4): Given two large shapes with 2, 3 and 5 parallel edges in mixed directions, then the lines are parallel, 12 units apart and symmetrical around the centre line (within 1 unit). Given shapes too small for that, then the lines are closer, all different, and all touch both outlines.
- [x] AC-5 (FR-5): Given a self-loop, an edge from a shape to the frame around it, shapes with the same centre, and overlapping shapes, then every route is at least 10 units long and starts and ends on the outlines of its shapes.
- [x] AC-6 (FR-6): Given an end placed at 25% of a shape's top, when either shape has moved and its edges are re-routed, then the end is still at 25% of the top, and the line passes through the other shape's centre (within 1 unit).
- [x] AC-7 (FR-7): Given each kind of invalid input, then the error names the element, and no routes are returned.
- [x] AC-8 (FR-8): Given the built package file installed in an empty project outside the repo, then a type-checked example lays out a diagram in Node and in a browser. The boundary check finds no import from the tester, the editor library or browser interfaces.
- [x] AC-9 (FR-9): Given a minimal test page without the tester's code, when it embeds the editor library with a diagram, then the diagram is drawn and a shape can be moved and the move undone.

### Input
- [x] AC-10 (FR-10): Given a start folder with subfolders and mixed files, then the file browser lists only folders and the supported files. A request for a file outside the folder, also through a symbolic link, is refused.
- [x] AC-11 (FR-11): Given the sample layout files of OntologyTools (ACME v4.0 and B v2.0, levels 1 to 4) with their `.ttl`, when each is opened, then every shape, frame, grid and route has the stored position, and names, kinds and colours match the ontology diagram editor. The same holds for one file of each format version 1 to 7.
- [x] AC-36 (FR-33): Given a level 3 file whose frame members are listed in the level 2 file, when level 3 is opened, then an edge between two of these members counts as inside the frame. When the level 2 file is missing, then the diagram still opens, the edge does not count as inside, and a message names the frame.
- [x] AC-12 (FR-12): Given a layout file without its `.ttl`, with a broken one, and with one that lacks a shape, then the diagram opens each time, the affected names are the last parts of their identifiers, and a message gives the reason.
- [x] AC-13 (FR-13): Given a draw.io file with every listed shape, an unlisted shape, a container, and edges with bend points, dashes and labels, when it is opened compressed and uncompressed, then positions, outlines, colours and texts match, and the unlisted shape is a plain box with its text. Given a file with two pages, then the user is asked which one to open.
- [x] AC-14 (FR-14): Given shapes copied in the draw.io desktop app, and given draw.io XML text, when pasted into the tester, then the diagram appears.
- [x] AC-15 (FR-15): Given a draw.io diagram with one loose edge, then all other elements are shown, and a message says that 1 edge was left out.
- [x] AC-16 (FR-16): Given an open diagram, when a damaged file is opened or ordinary text is pasted, then a message gives the reason and the diagram and its undo history are unchanged.
- [x] AC-17 (FR-17): Given a file whose edges have bend points, when it is opened, then the bend points are shown and Undo is disabled.

### Layout and editing
- [x] AC-18 (FR-18): Given an ontology layout with edges inside a frame, across its border, attached to it and outside it, when one shape is selected and "Layout Edges" is pressed, then all edges except those inside the frame are laid out, the routes and placed ends of those inside are unchanged, no other edge has a placed end, and label offsets are unchanged.
- [x] AC-19 (FR-18): Given a draw.io diagram with an edge inside a container, when "Layout Edges" is pressed, then that edge is laid out too.
- [x] AC-20 (FR-19): Given an open diagram, when "▾" is opened and "Center-to-center" is chosen, then it is marked and the edges are laid out in one undo step.
- [x] AC-21 (FR-20): Given a shape with an edge with bend points, an edge with a placed end and a plain edge, when the shape is dragged, then before the drop all three already follow the pointer, the bend points are gone, the placed end is at the same relative position, and no edge of another shape changes.
- [x] AC-22 (FR-21): Given an edge with bend points inside a frame, when one of its shapes is dragged, then its bend points are unchanged and its ends lie on the outlines. Given two parallel edges inside a frame without bend points or placed ends, when one of their shapes is dragged, then both stay visible side by side as in AC-4. When both shapes are dragged together, then the whole route moves by the same distance.
- [x] AC-23 (FR-22): Given a frame with members, when it is dragged, then its members and the edges inside it move by the same distance, and edges across its border are re-drawn. When it is resized, then an edge attached to it ends on the new border. Given a member of an ontology frame, when it is dragged over the frame's border, then the frame has grown around it, in the same undo step; a draw.io container keeps its size.
- [x] AC-24 (FR-23): Given a selected edge, when its end is dragged to each side in turn and dropped near a quarter point, then it lies on that point, the other end has not moved and the edge connects the same shapes. With Alt held, it does not snap.
- [x] AC-25 (FR-24): Given an edge label, when it is dragged and its edge is then laid out, then its offset from the middle of the edge is as dragged.
- [x] AC-26 (FR-25): Given a move, an end drag and a "Layout Edges", when Undo is pressed three times and Redo three times, then each step restores the exact earlier or later layout. Escape during a drag leaves the layout and history as they were.
- [x] AC-27 (FR-26): Given a large diagram, when "Fit" is pressed, then the whole diagram is visible. "+" and "−" zoom in and out. None of them adds an undo step.
- [x] AC-28 (FR-27): Given a diagram with moved shapes, placed ends and parallel edges, when it is copied and the clipboard content is opened again in the tester, then positions, outlines, texts (with their line breaks and spaces), bend points and ends are the same (within 1 unit). With two shapes selected, only these and the edges between them are copied. The content opens in the draw.io desktop app without an error.
- [x] AC-29 (FR-28): Given a session that uses every function, then all files under the start folder are unchanged.

### Tests and quality
- [x] AC-30 (FR-29, FR-30): Given the test set, then every listed kind of diagram is present and the tests pass. When one expected route is changed by 5 units, then the test fails and names the diagram and the edge.
- [x] AC-31 (FR-31): Given a changed algorithm, when the picture command runs, then it shows old and new side by side for exactly the changed diagrams, and the stored layouts stay as they are. The user has approved the picture of every expected layout in the first version (a manual check, recorded in the Q&A log).
- [x] AC-32 (FR-32): Given 500 random diagrams from a fixed seed, then every general rule holds.
- [x] AC-33 (Speed): Given a diagram with 200 shapes and 300 edges, then the two time limits are met.
- [x] AC-34 (Privacy, Safety): Given a diagram whose labels contain a script and a link to an external image, when it is opened, then nothing runs and no request leaves the computer. The server does not answer on another network address.
- [x] AC-35 (Browsers): Given Chrome and Safari's engine, then the end-to-end test that opens, lays out, drags an end, undoes and copies passes in both.

## Edge cases and failure modes
- **Draw.io edge that draw.io routes itself** (for example, right-angled without stored bend points): draw.io doesn't store the route, so the tester shows a straight line between the stored or automatic ends.
- **Edge attached to another edge in draw.io:** treated as a loose edge (FR-15).
- **Draw.io edge fixed to a point inside a shape** (for example, its centre): that end is an automatic end, not a placed one, so it lies on the side facing the other shape or the nearest bend point (idea Q29).
- **Blank lines in a label, copied for draw.io:** known limit: a blank line between lines of text may lose its font and size, so the line spacing can change slightly. The text stays the same (idea Q30).
- **Automatic end moved by hand in draw.io after "Copy for Draw.io":** known limit, found in the code and not tried in draw.io: pasted back, the end may still count as automatic, and then leaves its place when its shape is moved (idea Q30).
- **Draw.io shape that is rotated:** shown unrotated at its stored position and size.
- **Shape with zero width or height:** laid out as a point; an edge between two shapes at the same point gets the loop of FR-5.
- **Dragging shapes until they overlap:** the edge becomes a loop (FR-5) and is straight again once they are apart, also inside a frame and when they are dragged apart later. The corners of such a loop are not bend points of the edge. An edge with a placed end stays straight (FR-6).
- **Frame without members in a layout file:** shown as a frame; there is nothing inside it to protect.
- **Diagram without edges:** "Layout Edges" changes nothing and adds no undo step. The same holds if the layout is already as computed.
- **Port already in use:** the tester doesn't start and says why.
- **Opened file changes on disk:** the tester doesn't notice; the user opens it again.

## Open questions
_None. The following defaults were chosen by Claude and not asked one by one: the 12-unit distance (FR-4), the special cases in FR-5, label offsets (FR-18), the list of test diagrams (FR-29), the speed limits and the browsers._
