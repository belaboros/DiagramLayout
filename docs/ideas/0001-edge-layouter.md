# 0001 · EdgeLayouter library and LayoutTester application

- **Status:** done
- **Scope:** system (libraries `edge-layouter` and `diagram-editor`, app `layout-tester`)
- **Captured:** 2026-12-17
- **Spec:** [0001-edge-layouter](../specs/0001-edge-layouter/spec.md) (implemented)

## Original idea

> I want to build an TypeScript library that lays out edges between nodes of a diagram (various kinds of trees, graph, ...)
>
> Expected outcome in this git repo:
> * LayoutTester application
> * EdgeLayouter library
>
>
> About the LayoutTester application
> * use it to develop, test and experiment with the various edge layouting algorithms and/or manual editing the diagram layouts
> * Extract the diagram drawing and editing capability from this git repo: https://github.com/belaboros/OntologyTools/tree/main/apps/ontology-diagram-editor
> * inputs: paste a draw.io diagram, open a draw.io diagram, open an ontology.owl.ttl.*.json file
> * "Layout Edges" button
> * "▾" drop-button for the edge-layout options
> * edge-layout options:
>      - center-to-center: the edge/arrow goes from the center of the source node to the centyer of the target node (but only drawn between the 2 nodes)
> * the user can drag and move the nodes around
> * the user can also select an edge and move the starting/ending points around the perimeter of the start/end nodes
> * edges within the "Frames" coming from an ontology.owl.ttl.*.json diagram should not be re-layouted
> * when I move/draw a shape around the edges coming from/to it, shall be re-drawn.
> * keep existing buttons: "Undo", "Redo", "Fit", "+", "-", "Copy for Draw.io"
>
> The EdgeLayouter library should be usable from other applications
>
> I want to have a set of automatic test of graphs and the expected layout of diagrams.

## Q&A log

<!--
Append one entry per question, oldest first. Never delete entries.

### YYYY-MM-DD · <stage: idea | spec | plan | implement | review | architecture | scaffold> · Q<n>
**Asked by:** Claude | user
**Q:** [<skill · stage>] <question exactly as asked>
**Options offered:** <list, or "free text">
**A:** <the answer, verbatim if it is the user's; a summary if it is Claude's>
**Effect:** <what changed because of it, e.g. "added FR-4 to spec">
-->

### 2026-12-17 · spec · Q1
**Asked by:** Claude
**Q:** [spec · interview] Which scope should this spec have? It creates a library `edge-layouter` (no UI, usable from other applications) and an app `layout-tester` that uses it. No shared dataset seems needed, because the tester only opens files you pick.
**Options offered:**
- System, one spec (Recommended): One spec in docs/specs/ covers the library edge-layouter and the app layout-tester. No shared dataset.
- System, plus editor library: Same, but the extracted diagram drawing and editing code also becomes its own reusable library, next to edge-layouter.
- Split in two specs: This spec covers only the library; the tester app gets its own idea and spec afterwards.

**A:** "System, plus editor library"
**Effect:** Scope is `system`: libraries `edge-layouter` and a diagram editor library, and the app `layout-tester`. No shared dataset.

### 2026-12-17 · spec · Q2
**Asked by:** Claude
**Q:** [spec · interview] Which edges count as "within the Frames" and must stay untouched by "Layout Edges"? In your sample files, some edges connect two shapes inside the same frame, some cross a frame's border, and some start or end at the frame itself.
**Options offered:**
- Both ends in same frame (Recommended): Only edges whose source and target are both inside the same frame (also nested, also crossing grids) stay. Edges that cross the border or attach to the frame itself are laid out.
- Any end inside a frame: An edge stays as soon as one of its ends is a shape inside a frame. Only edges between shapes outside frames, or to a frame itself, are laid out.

**A:** "Both ends in same frame (Recommended)"
**Effect:** Defines "edge inside a frame" in the spec.

### 2026-12-17 · spec · Q3
**Asked by:** Claude
**Q:** [spec · interview] An ontology.owl.ttl.L*.json file has no names, colours or shape kinds; the old editor took them from the .ttl file. What should the tester show when you open such a JSON file?
**Options offered:**
- Names from the JSON keys (Recommended): Names come from the last part of each IRI, e.g. 'DEV_to_ACC', and edges get their property name. One neutral look. No Turtle parser is needed.
- Also read the .ttl: Load the matching .ttl too, so labels, kinds and colours look as in the ontology editor. Brings over the ontology reader and its Turtle parser.

**A:** "Also read the .ttl"
**Effect:** The tester reads the matching `.ttl`; labels, kinds and colours look as in the ontology editor.

### 2026-12-17 · spec · Q4
**Asked by:** Claude
**Q:** [spec · interview] When you move a shape, its edges are re-drawn. What should happen to an edge end that you placed by hand on the perimeter earlier?
**Options offered:**
- Keep on move, reset on button (Recommended): Moving a shape keeps the hand-placed end at the same relative spot; the other ends follow the chosen algorithm. Pressing 'Layout Edges' re-lays everything, hand-placed ends included.
- Always keep: Hand-placed ends survive both moving and 'Layout Edges', until you reset them explicitly.
- Never keep: Any move of a connected shape or 'Layout Edges' replaces the hand-placed ends.

**A:** "Keep on move, reset on button (Recommended)"
**Effect:** Requirements for placed ends on move and on "Layout Edges".

### 2026-12-17 · spec · Q5
**Asked by:** Claude
**Q:** [spec · interview] The tester has to find the .ttl that belongs to an opened ontology.owl.ttl.L*.json. A plain web page can't look into your folders by itself. How should the tester open files?
**Options offered:**
- Small local server (Recommended): As in the ontology editor: you start it on your machine, pick a file in its file browser, and it finds the .ttl next to the JSON. Only files under a start folder are reachable.
- Pure web page: No server. You pick the JSON and the .ttl together in the normal file dialog. Could also be hosted as a static page.

**A:** "Small local server (Recommended)"
**Effect:** The tester runs locally with a server limited to a start folder, and has a file browser.

### 2026-12-17 · spec · Q6
**Asked by:** Claude
**Q:** [spec · interview] Your list of buttons to keep has no 'Save'. How should results leave the tester?
**Options offered:**
- Copy, plus save as test (Recommended): 'Copy for Draw.io' as today, plus 'Save as test case', which stores the diagram and its current layout as an automatic test. Opened files are never changed.
- Only Copy for Draw.io: Nothing is written to disk. Expected layouts for tests are written by hand or by a script.
- Also save opened files: As the first option, plus a 'Save' button that writes the new layout back to the opened .drawio or .json file.

**A:** "postpone the "Save as" button for a future version."
**Effect:** The first version writes nothing to disk; "Copy for Draw.io" is the only way out. "Save as" is a non-goal for now.

### 2026-12-17 · spec · Q7
**Asked by:** Claude
**Q:** [spec · interview] You wrote "when I move/draw a shape around". How much editing should the tester allow?
**Options offered:**
- Layout only (Recommended): Move shapes, resize frames, move edge ends and labels. No adding, deleting or reconnecting; the diagram's content comes from the opened file.
- Also add and delete: As above, plus drawing new shapes and edges and deleting them, so you can build small test graphs directly in the tester.

**A:** "Layout only (Recommended)"
**Effect:** Adding, deleting and reconnecting are non-goals.

### 2026-12-17 · spec · Q8
**Asked by:** Claude
**Q:** [spec · interview] Which edge-layout options should this first version contain?
**Options offered:**
- Only center-to-center (Recommended): One algorithm, but the library and the '▾' menu are built so that another one can be added without changing the tester. Others become later ideas.
- Plus orthogonal: Also right-angled edges, starting from the simple orthogonal routing that the ontology editor already has.
- Plus orthogonal and tree: Also right-angled edges, and a tree style where the edges of one parent share a common trunk, as in org charts.

**A:** "Only center-to-center (Recommended)"
**Effect:** One algorithm in this spec; the list of algorithms comes from the library, so another one needs no change in the tester.

### 2026-12-17 · spec · Q9
**Asked by:** Claude
**Q:** [spec · interview] How much of a draw.io diagram must the tester understand when you paste or open one?
**Options offered:**
- Common shapes (Recommended): Rectangles, rounded rectangles, pills, ellipses, diamonds, containers, arrows and labels, with their colours. Any other shape is shown as a plain box with its text. Files with several pages let you choose one.
- Boxes and edges only: Every shape becomes a plain box with its text. Enough to test edge layout, but looks different from the original, and edges end at the box, not at a round outline.
- Keep everything: As 'Common shapes', and 'Copy for Draw.io' also returns styles and data the tester doesn't understand unchanged, so you can use it to fix real draw.io diagrams.

**A:** "Common shapes (Recommended)"
**Effect:** Draw.io import requirements; unknown shapes become plain boxes; copying back does not preserve what the tester doesn't understand.

### 2026-12-17 · spec · Q10
**Asked by:** Claude
**Q:** [spec · interview] With center-to-center, two or more edges between the same two shapes get exactly the same line and hide each other. What should happen?
**Options offered:**
- Let them overlap (Recommended): Strict center-to-center, exactly as you described it. Simple and predictable; you can separate them by dragging an end. Spreading can become its own layout option later.
- Spread them slightly: Parallel edges are drawn side by side with a small gap, so each stays visible. They then no longer aim exactly at the centres.

**A:** "Spread them slightly"
**Effect:** Parallel edges are spread side by side around the centre line; a single edge aims exactly at the centres.

### 2026-12-17 · spec · Q11
**Asked by:** Claude
**Q:** [spec · interview] 'Layout Edges' leaves edges inside a frame alone. What should happen to such an edge when you move one of its two shapes inside the frame? (Moving the whole frame always moves its edges along unchanged.)
**Options offered:**
- Re-draw it too (Recommended): Only the edges of the moved shape are re-drawn with the chosen algorithm, also inside a frame. Otherwise they would no longer touch the shape.
- Only adjust its ends: The edge keeps its bend points and only its ends follow the shape, as in the ontology editor today.

**A:** "Only adjust its ends"
**Effect:** Edges inside a frame are never laid out by an algorithm; on a move they keep their bend points and only their ends follow.

### 2026-12-17 · spec · Q12
**Asked by:** Claude
**Q:** [spec · interview] For the automatic tests with graphs and expected layouts: who decides that an expected layout is correct?
**Options offered:**
- Rules plus approved examples (Recommended): A set of test diagrams (trees, graphs, frames, your ontologies) with stored expected layouts that you approve once as pictures, plus rules checked on every result, such as 'the line aims at both centres'.
- Approved examples only: Only the stored expected layouts; any difference fails the test until you approve the new result.
- Rules only: No stored layouts; only general rules are checked on every test diagram.

**A:** "Rules plus approved examples (Recommended)"
**Effect:** Requirements for the test set: stored layouts approved by the user from pictures, plus general rules.

### 2026-12-17 · spec · Q13
**Asked by:** Claude
**Q:** [spec · interview] Draw.io diagrams can have containers, which look like frames. Should 'Layout Edges' also leave edges alone when both ends are inside the same draw.io container?
**Options offered:**
- No, lay them out (Recommended): The exception holds only for frames from an ontology JSON, as you wrote. In a draw.io diagram every edge is laid out.
- Yes, same as frames: One rule for both kinds of input: edges inside a container or frame stay as they are.
- Let me switch it: A checkbox in the '▾' menu, 'Keep edges inside frames', on for ontology files and off for draw.io diagrams when opened.

**A:** "No, lay them out (Recommended)"
**Effect:** Only frames and grids from an ontology layout file protect the edges inside them.

### 2026-12-17 · spec · Q14
**Asked by:** Claude
**Q:** [spec · interview] How should other applications get the EdgeLayouter library?
**Options offered:**
- Ready to package (Recommended): It works in browser and Node, has no dependency on the tester or the editor, and can be built into an installable package file. Publishing to npm is a later decision.
- Publish to npm now: Publishing a public npm package is part of this spec: name, version numbers, release steps.
- Only inside this repo: Only apps in this monorepo use it; others would copy the code.

**A:** "Ready to package (Recommended)"
**Effect:** Packaging requirement for `edge-layouter`; publishing is a non-goal.

### 2026-12-17 · spec · Q15
**Asked by:** Claude
**Q:** [spec · interview] Should 'Layout Edges' work on the whole diagram or on a selection?
**Options offered:**
- Always all edges (Recommended): Every edge except those inside frames. One simple meaning.
- Selection if there is one: With shapes or an edge selected, only the selected edge or the edges touching the selected shapes; with nothing selected, all edges.

**A:** "Always all edges (Recommended)"
**Effect:** "Layout Edges" ignores the selection.

### 2026-12-17 · spec · Q16
**Asked by:** Claude
**Q:** [spec · interview] The old OntologyTools editor keeps its own copy of the drawing code for now. What is the plan for the two copies?
**Options offered:**
- Leave the old one alone (Recommended): We copy the code here once and don't touch OntologyTools. Switching the old editor to the new libraries can be a later idea there.
- Design for switching back: The editor library here must be able to replace the old editor's drawing code later, including its frame and grid commands, so nothing it needs may be dropped.

**A:** "Leave the old one alone (Recommended)"
**Effect:** One-time copy; OntologyTools is not changed; frame and grid commands are not brought over.

### 2026-12-17 · spec · Q17
**Asked by:** Claude
**Q:** [spec · approval] Do you approve spec 0001 (EdgeLayouter library, diagram editor library and LayoutTester app), including the defaults I chose: 12 units between parallel edges, loops for self-connected or overlapping shapes, choosing in '▾' lays out at once, and pasting replaces the open diagram?
**Options offered:**
- Approve: The spec becomes 'approved', the idea 'specified', and the indexes are updated. Next step: /plan 0001 in a fresh session.
- Change something first: Tell me what to change; the spec stays a draft until you approve it.

**A:** "Approve"
**Effect:** Spec 0001 is `approved`, idea 0001 is `specified`.

### 2026-12-17 · plan · Q18
**Asked by:** Claude
**Q:** [plan · spec correction] The spec says the tester reads layout file versions 1 to 6. In your OntologyTools folder, three of the sample files it names (ACME v4.0 L1, B v2.0 L3 and L4) are already version 7, which is not committed there yet. Version 7 only adds two settings: the level's line shape and the Auto-layout-2 configuration. Should the tester also read version 7?
**Options offered:**
- Yes, versions 1 to 7 (Recommended): The tester opens version 7 files and ignores the two new settings, because bend points are shown as stored and layout comes from '▾'. FR-11 and AC-11 change to 1 to 7.
- No, only 1 to 6: The spec stays as it is. Three of your current sample files would not open; the tests use their older, committed versions.

**A:** "Yes, versions 1 to 7 (Recommended)"
**Effect:** FR-11, AC-11 and "Apps and shared data affected" in the spec say versions 1 to 7; the two new settings are ignored.

### 2026-12-17 · plan · Q19
**Asked by:** Claude
**Q:** [plan · spec correction] A layout file lists only the frame members that its own level adds. In ACME v4.0, for example, the L3 file shows the frame 'Productionization', but its members are listed only in the L2 file. So L3 alone doesn't tell which edges are inside a frame. How should the tester find the members?
**Options offered:**
- Read the lower levels too (Recommended): Opening L3 also reads L1 and L2 of the same ontology from the same folder, only for frame members and grid settings. If such a file is missing, or the format is too old to list members (versions 1 and 2), the frame is shown without those members and a message says so.
- By position: Every shape that lies completely inside a frame's box counts as its member. Works with one file alone, but a shape that only happens to lie there is treated as a member too.
- Lower levels, else by position: As the first option, but where a lower file is missing or too old, position decides instead of showing a message only.

**A:** "Read the lower levels too (Recommended)"
**Effect:** New FR-33 and AC-36 in the spec.

### 2026-12-17 · plan · Q20
**Asked by:** Claude
**Q:** [plan · spec gap] What should happen when you drag a shape out over the border of the ontology frame it belongs to? In the ontology diagram editor the frame grows so the shape stays inside. The spec doesn't say.
**Options offered:**
- Frame grows (Recommended): As in the ontology diagram editor; edges attached to the frame itself are then re-drawn, as when you resize it. Draw.io containers never grow.
- Frame keeps its size: The shape can lie outside its frame but still belongs to it, so edges inside the frame stay protected.

**A:** "Frame grows (Recommended)"
**Effect:** FR-22 and AC-23 in the spec extended.

### 2026-12-17 · plan · Q21
**Asked by:** Claude
**Q:** [plan · plan approval] Do you approve the plan for spec 0001, with its 28 tasks, the four root ADRs 1000 to 1003 (two libraries and one app, neutral diagram, library interface, expected layouts) and the spec corrections from your last three answers?
**Options offered:**
- Approve: The plan becomes 'approved', the ADRs 'accepted', the idea 'planned', and the indexes are updated. Nothing is committed. Next step: /implement 0001 in a fresh session.
- Change something first: Tell me what to change; the plan stays a draft and the ADRs stay proposed until you approve them.

**A:** "Approve"
**Effect:** Plan 0001 is `approved`, ADR-1000 to ADR-1003 are `accepted`, idea 0001 is `planned`.

### 2026-12-17 · implement · Q22
**Asked by:** Claude
**Q:** [add-language · ADR approval] The JS/TS quality gate is set up, and each commit-time check was proven to fail on a deliberate violation. Do you accept ADR-1004, which records it: npm workspaces, TypeScript 6.0.3 (typescript-eslint doesn't support 7 yet), at least 80 % of lines covered over all apps and libraries together, and the security rule detect-object-injection off for TypeScript because it flags every points[i]?
**Options offered:**
- Accept (Recommended): ADR-1004 becomes 'accepted' and T1 of spec 0001 is ticked. Nothing is committed.
- Accept, coverage per unit: As above, but every app and library must reach 80 % on its own, so a weakly tested one can't hide behind the others.
- Change something first: Tell me what to change; the ADR stays 'proposed' and T1 stays open.

**A:** "Accept (Recommended)"
**Effect:** ADR-1004 is `accepted`, T1 of spec 0001 is done, idea 0001 is `in-progress`.

### 2026-12-17 · implement · Q23
**Asked by:** Claude
**Q:** [implement · spec gap] You put one end of an edge at a fixed place on its shape, then drag the two shapes until they overlap. How should this edge be drawn while they overlap? The spec asks for a loop between overlapping shapes, but also for a straight line aimed at a placed end. In both options the placed end keeps its place, the edge is straight again once the shapes are apart, and an edge from a shape to itself stays a loop.
**Options offered:**
- Loop around (Recommended): The edge leaves from the placed end and runs around the outside of both shapes, on the side where you placed the end. Always easy to see, and the same rule as for edges without placed ends.
- Straight line: The edge stays a straight line from the placed end towards the centre of the other shape. Simpler, but it runs over the shapes and can be short; only if it is shorter than 10 units does it become a loop.

**A:** "Straight line"
**Effect:** FR-6 and the edge case "Dragging shapes until they overlap" in the spec, and "Routing rules" in the plan extended.

### 2026-12-17 · implement · Q24
**Asked by:** Claude
**Q:** [implement · layout approval] Do you approve the center-to-center layouts of all 11 test diagrams as the expected ones? The pictures should now be open in your browser (file: libs/edge-layouter/tests/layouts/pictures.html). Diagrams: cycle, dense, nested-containers, ontology-frames, ontology-grid, org-chart, outlines, overlapping, parallel-edges, self-loops, tree. One thing to look at: in 'overlapping', shapes c and d touch side by side, so the loop from c runs across d before it turns back.
**Options offered:**
- Approve all 11: The layouts are stored as expected results. From then on a test fails and names the diagram and edge when one changes, until you approve the new picture.
- All except 'overlapping': The other 10 are stored. The loop between side-by-side shapes is changed first, so it doesn't cross a shape, and you get a new picture of it.
- Change something first: Nothing is stored. Tell me which diagram looks wrong and how it should look.

**A:** "Approve all 11"
**Effect:** The expected layouts of all 11 diagrams are stored (T10, AC-31).

### 2026-12-17 · implement · Q25
**Asked by:** Claude
**Q:** [implement · record the draw.io clipboard] The tester must accept shapes pasted from the draw.io desktop app. To build this against real data, I need one real copy from your draw.io app (version 32.8.0), because it may put another format on the clipboard than its documentation says. Could you please make that copy now? (Open the sample diagram `apps/layout-tester/tests/drawio-import/fixtures/shapes.drawio`, press Cmd+A and Cmd+C, don't copy anything else. Claude then reads the clipboard once, checks that it holds only this sample, and stores it as a test file in the repo, which is public.)
**Options offered:**
- Copied (Recommended): The copy is on the clipboard now. I record it and build the reader and its tests against it.
- Skip the recording: I build the reader for the formats in the plan (draw.io XML, raw or URL-encoded, also inside clipboard HTML), without a real sample. If draw.io uses another format, we only notice in the manual paste check at the end (T27).

**A:** "Copied (Recommended)"
**Effect:** Recorded as `clipboard.txt` and `clipboard.html` beside the sample. draw.io 32.8.0 writes the URL-encoded XML of one `mxGraphModel` as `text/plain`, and the same text inside a `<span>` as `text/html`, as the plan expected. Nothing in the plan changes.

### 2026-12-17 · implement · Q26
**Asked by:** Claude
**Q:** [implement · manual checks] The automatic tests pass, but three things can only be checked by hand. Could you please do these checks now, with the tester in Safari? (1) draw.io → tester: copy the 9 shapes and 3 edges of `apps/layout-tester/tests/drawio-import/fixtures/shapes.drawio` in draw.io desktop and paste them with Cmd+V. (2) Tester → draw.io: move a shape and an end of an edge, click "Copy for Draw.io" and paste into a new draw.io diagram. (3) Real ontology: open ACME B v2.0, level 4, from the OntologyTools `data/` folder and compare it with the old editor. Did all three work as expected?
**Options offered:**
- All three work (Recommended, if that is what you see): The result is logged, T27 is ticked, and T28 follows.
- Something is different: Tell me the number of the check and what you saw. I fix it with a test first, then ask you to repeat only that check.
- I can't do all of them now: Tell me which ones you did and what you saw. T27 stays open until the others are done.

**First reply:** "Make it possible to copy the command from this dialog. I don't want to re-type it." Claude repeated the steps in the chat in copyable blocks.
**Q (user):** "The web app on http://127.0.0.1:5180 does not allow opening …/DiagramLayout/apps/ directory. It shows only the data directory."
**Answer (Claude):** This is intended: the tester only shows the folder it was started with. `shapes.drawio` in check 1 is opened in the draw.io desktop app, not in the tester.
**A:** "all three work"
**Effect:** The manual checks of AC-11, AC-14 and AC-28 passed, with the clipboard in Safari (T27). Nothing in the spec or plan changes.

### 2026-12-17 · review · Q27
**Asked by:** Claude
**Q:** [review-spec · follow-up decision] Two straight parallel edges between the same two shapes inside a frame end up exactly on top of each other once you drag one of the shapes, so one hides the other. The spec doesn't say what should happen: it spreads parallel edges everywhere else, but for edges inside a frame it only says that bend points stay and the ends follow the shapes (FR-21). What should happen?
**Options offered:**
- Keep them side by side (Recommended): Parallel edges without bend points inside a frame are spread when one of their shapes is dragged, as outside a frame. Edges with bend points stay as they are. FR-21 and the plan are updated, and a task is added.
- Leave it as it is: They may cover each other after a drag. You can separate them by dragging an end. The spec notes this as a known limit.

**A:** "Keep them side by side (Recommended)"
**Effect:** FR-21, AC-22 and the plan say so; T29 implements it. T29 also fixes a defect the review found: an edge inside a frame that became a loop stayed one after its shapes were apart again.

### 2026-12-17 · review · Q28
**Asked by:** Claude
**Q:** [review-spec · public repo] The Q&A log (entry Q26) quotes your message word for word, including a local path with your account name. This repo is public, so it would be published with the next push. Should the path be shortened?
**Options offered:**
- Shorten it (Recommended): The quote then says "…/DiagramLayout/apps/". The rest of your words stays exactly as you wrote it.
- Keep it word for word: The full path is published when you commit and push.

**A:** "Shorten it (Recommended)"
**Effect:** The path in Q26 is shortened; nothing else in the quote changed.

### 2026-12-17 · review · Q29
**Asked by:** Claude
**Q:** [review-spec · follow-up decision] The third review of spec 0001 found two small draw.io problems. (1) An edge that draw.io fixes to the centre, or another point inside a shape, starts at the nearest side in the tester (for the centre: the middle of the top), and stays there when shapes move. draw.io starts it on the side facing the other shape. The spec doesn't say what should happen. (2) "Copy for Draw.io" loses repeated and leading spaces in labels with several lines, although the spec asks for the same texts (FR-27). What should happen?
**Options offered:**
- Fix both (Recommended): An end fixed to a point inside a shape becomes an automatic end, so it faces the other shape, as draw.io shows it for the centre. Spaces are kept in copies. The spec and plan are updated and one task is added; /implement-loop 0001 then does it and reviews again.
- Accept both and close: Both are written into the spec as known limits. The spec becomes implemented and the idea done now.
- Fix only the spaces: The spaces are fixed in one task. The edge ends stay as they are and are written into the spec as a known limit.

**A:** "Fix both (Recommended)"
**Effect:** New edge case in the spec, AC-28 names line breaks and spaces, the plan is updated, and T32 implements both.

### 2026-12-17 · review · Q30
**Asked by:** Claude
**Q:** [review-spec · follow-up decision] The fourth review of spec 0001 passes all 36 acceptance criteria, but found two small draw.io problems. (1) Reproduced: blank lines in a label with several lines lose their font and size in "Copy for Draw.io", so line spacing can change slightly. (2) Only read from the code, not tried: an automatic edge end that you move by hand in draw.io and paste back may still count as automatic, and then jumps when its shape moves. What should happen?
**Options offered:**
- Accept both and close (Recommended): Both are written into the spec as known limits. No further code changes are made for them.
- Fix both: One follow-up task is added, which first checks (2) in draw.io. The spec stays open until you run /implement-loop 0001 again.
- Fix only the moved ends: One task checks and fixes (2). The blank lines are written into the spec as a known limit. The spec stays open until then.

**A:** "Accept both and close (Recommended)"
**Effect:** Both are in the spec's edge cases as known limits. The spec is implemented and the idea done.

### 2026-12-17 · review · Q31
**Asked by:** Claude
**Q:** [review-spec · missing ADR] The end-to-end tests run in their own GitHub workflow, .github/workflows/e2e.yml. This is a repo tooling decision, so it needs an accepted root ADR, but there is none: the template's ADR-0022 is only proposed and asks for more (only affected apps, a nightly run, a required check). What should happen?
**Options offered:**
- Add ADR-1005 (Recommended): I write a short root ADR that records the workflow as built: one job for all workspaces in Chromium and WebKit, on pull requests, on main and on demand. Choosing this also accepts the ADR.
- Build ADR-0022 fully: A follow-up task extends the workflow to everything ADR-0022 describes. The spec stays open until that is done.
- Leave it without an ADR: The plan and the JS/TS rules remain the only record. This is logged as your exception to the rule.

**A:** "Add ADR-1005 (Recommended)"
**Effect:** ADR-1005 is written and accepted. ADR-0022 stays proposed.
