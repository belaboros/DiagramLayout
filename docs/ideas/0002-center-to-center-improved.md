# 0002 · Center-to-center improved edge layouter

- **Status:** done
- **Scope:** system (library `edge-layouter`)
- **Captured:** 2026-12-20
- **Spec:** [0002-center-to-center-improved](../specs/0002-center-to-center-improved/spec.md) (implemented)

## Original idea

> I was able to reduce the number of nodes crossed by edges for the center-to-center edge layouter by moving the starting/ending points of some of the edges along the edges of their shapes.
>
> See the attached screenshot.
>
> Let's create an center-to-center improved edge layouter that does it automatically.

The attached screenshot, with the ends moved by hand:

![Ontology diagram with straight edges, some of whose ends were moved along the outlines of their shapes](img/0002-hand-adjusted-ends.jpg)

## Q&A log

### 2026-12-20 · spec · Q1
**Asked by:** Claude
**Q:** [spec · interview] Which scope should this have? I propose: a second algorithm in the library `edge-layouter`, next to the unchanged 'Center-to-center'. The tester's '▾' menu picks it up by itself. No dataset is read or written, and no other app depends on it.
**Options offered:**
- New algorithm beside it (Recommended): System scope, because a library changes. 'Center-to-center' and its approved test layouts stay as they are, so you can compare the two in the tester.
- Replace center-to-center: The existing algorithm gets the improvement. Only one menu entry, but strict center-to-center is gone and its approved layouts must be approved again.
- New algorithm, also the default: Both exist, but the tester starts with the improved one chosen. This also changes the tester.

**A:** "New algorithm beside it (Recommended)"
**Effect:** Scope is `system` (library `edge-layouter`). "Center-to-center" stays unchanged and stays the tester's default.

### 2026-12-20 · spec · Q2
**Asked by:** Claude
**Q:** [spec · interview] Which shapes count as 'crossed' by an edge? An edge never counts as crossing its own two shapes, the frames around them, or what is inside them. The open point is frames and the bars of a crossing grid, such as AWS or LAB in your screenshot.
**Options offered:**
- Every other shape (Recommended): Plain shapes, frames, containers, grid bars and headings all count. This fits your screenshot, where 'pays for' reaches LAB above the AWS bar. Crossing a frame and two shapes in it counts as three.
- All except grid bars: Bars lie on top of each other anyway, so passing over one to reach another doesn't count. Frames still count.
- Only plain shapes: Passing through a frame's empty area or a grid doesn't count; only the shapes in it do.

**A:** "Every other shape (Recommended)"
**Effect:** Defines "crossed shape" in the spec.

### 2026-12-20 · spec · Q3
**Asked by:** Claude
**Q:** [spec · interview] In dense diagrams, some edges cross a shape wherever their ends are. In ACME v4.0 L4, 5 of 62 edges still did in my sketch. What should happen to such an edge?
**Options offered:**
- Straight, fewest crossings (Recommended): The edge stays one straight line, with its ends where it crosses the fewest shapes. If moving the ends doesn't reduce the number, it stays center-to-center.
- Bend around the shape: Such an edge may get bend points to avoid every shape. Cleaner, but a much larger algorithm and no longer only moved ends.
- Leave it center-to-center: Ends move only if that removes all crossings of the edge; otherwise the edge stays as it was.

**A:** "Straight, fewest crossings (Recommended)"
**Effect:** Edges stay straight; bend points are a non-goal; an end moves only if that reduces the number of crossed shapes.

### 2026-12-20 · spec · Q4
**Asked by:** Claude
**Q:** [spec · interview] Moving ends can make edges cross other edges more or less often: in ACME B L4 it went from 19 to 21 crossings in my sketch, in L3 from 7 to 5. How much should the algorithm care about edges crossing each other?
**Options offered:**
- As a tie-breaker (Recommended): Crossing fewer shapes always comes first. Among equally good places for the ends, it prefers the one that crosses fewer edges. Edges that cross no shape are not moved.
- Ignore it: Only shapes matter. Among equally good places, the one nearest to center-to-center wins. Simplest and most predictable.
- Also move ends for it: Ends also move to reduce crossings between edges, even if the edge crosses no shape. Moves many more edges away from center-to-center.

**A:** "As a tie-breaker (Recommended)"
**Effect:** Order of preference in the spec: fewest crossed shapes, then fewest crossed edges. Edges that cross no shape are not moved for this.

### 2026-12-20 · spec · Q5
**Asked by:** Claude
**Q:** [spec · interview] An edge that avoids a shape can still pass so close to it that it seems to touch it. Should the algorithm keep a distance?
**Options offered:**
- Keep 5 units if possible (Recommended): When it moves an end, it prefers places where the line stays at least 5 units away from other shapes. If there is none, passing closer is still better than crossing. An edge that is only close to a shape, without crossing it, is not moved.
- Too close counts as crossing: An edge nearer than 5 units to a shape is treated as crossing it, so its ends move too. More edges leave the centre line.
- No distance: Only real crossings matter; a line may pass right beside a shape.

**A:** "Keep 5 units if possible (Recommended)"
**Effect:** A preferred distance of 5 units, for moved edges only.

### 2026-12-20 · spec · Q6
**Asked by:** Claude
**Q:** [spec · interview] Parallel edges connect the same two shapes and lie side by side, 12 units apart, such as 'resource owned by' and 'creates, manages, shares' in your screenshot. What should happen when some of them cross another shape?
**Options offered:**
- Move them as a group (Recommended): The edges stay parallel and evenly spaced, and the whole group moves to where its edges together cross the fewest shapes. They may lie closer together where a shape is small.
- Move each on its own: Only the crossing edges move. This can avoid more shapes, but the edges are then no longer parallel and may cross each other.
- Don't move them: Parallel edges stay as in center-to-center, even if they cross shapes. Simplest.

**A:** "Move them as a group (Recommended)"
**Effect:** Requirement for parallel edges: moved as one group, parallel and evenly spaced.

### 2026-12-20 · spec · Q7
**Asked by:** Claude
**Q:** [spec · interview] When several edges move their ends to the same side of a shape, their ends can land on one point, so the arrowheads cover each other. In your screenshot, three edges reach LAB's left side a little apart. What should the algorithm do?
**Options offered:**
- Keep ends apart if possible (Recommended): A moved end prefers a place at least 12 units from the other ends on that shape, as between parallel edges. Avoiding shapes still comes first; if there is no room, ends may be closer.
- Allow the same point: Each edge takes its best place, whatever the others do. Simpler, but arrowheads can cover each other.

**A:** "Keep ends apart if possible (Recommended)"
**Effect:** A preferred distance of 12 units between a moved end and the other ends on the same shape.

### 2026-12-20 · spec · Q8
**Asked by:** Claude
**Q:** [spec · interview] What should happen while you drag a shape with the improved algorithm chosen? Today, only the edges of the dragged shape are re-drawn. A shape dragged onto someone else's edge is then crossed by it.
**Options offered:**
- Only its own edges (Recommended): As today: the dragged shape's edges look for the best ends at every step, so an end can jump to another place during the drag. Other edges change only when you press 'Layout Edges'.
- Also edges it now crosses: Edges of other shapes move their ends too when the dragged shape gets in their way. Changes a rule of spec 0001, and edges you didn't touch may move.
- Center-to-center while dragging: During the drag, its edges are plain center-to-center; the better ends are chosen when you drop. Calm, but the edges jump at the drop.

**A:** "Only its own edges (Recommended)"
**Effect:** FR-20 of spec 0001 also holds for the new algorithm.

### 2026-12-20 · spec · Q9
**Asked by:** Claude
**Q:** [spec · interview] You put one end of an edge somewhere by hand and then drag a shape. The placed end stays. Today the other, automatic end makes the line aim at its shape's centre. Should it look for a better place with the improved algorithm?
**Options offered:**
- Yes, the free end avoids shapes (Recommended): The placed end stays exactly where you put it; the free end moves if that makes the edge cross fewer shapes. An edge with both ends placed never changes its places.
- No, as today: An edge with a placed end follows the present rule and may cross shapes. Nothing changes for such edges.

**A:** "Yes, free ends avoids shapes. But executing the "center-to-center improved" can move any edge, even the manually modified edges."
**Effect:** While dragging, placed ends stay and free ends avoid shapes. "Layout Edges" resets placed ends and may move every edge it lays out, as in FR-18 of spec 0001.

### 2026-12-20 · spec · Q10
**Asked by:** Claude
**Q:** [spec · interview] How fast must the improved algorithm be? Center-to-center has a limit of 100 ms for 200 shapes and 300 edges, and 50 ms per step while dragging. My rough sketch took 33 ms for the 62 edges of ACME v4.0 L4, without the tie-breakers and distances you chose.
**Options offered:**
- 500 ms layout, 50 ms drag (Recommended): 'Layout Edges' on 200 shapes and 300 edges may take up to half a second; dragging stays as smooth as today. Leaves room for a thorough search.
- Same limits as today: 100 ms and 50 ms. Feels instant, but the search may have to be coarser and miss some good places.
- Quality first: Up to 2 seconds for 'Layout Edges' at that size, 50 ms per drag step. Allows trying edges in several orders.

**A:** "500 ms layout, 50 ms drag (Recommended)"
**Effect:** Speed limits in the spec.

### 2026-12-20 · spec · Q11
**Asked by:** Claude
**Q:** [spec · interview] When is the result good enough? Your ACME B v2.0 and ACME v4.0 ontologies, levels 1 to 4, are already in the repo as test files. In my sketch, all four ACME B levels reached 0 crossed shapes; ACME v4.0 reached 0, 0, 1 and 7.
**Options offered:**
- These numbers plus your approval (Recommended): Tests require at most these numbers, and that no edge ever crosses more shapes than with center-to-center. You also approve the pictures of all test diagrams, including ACME B L4, as you did for center-to-center.
- Only your approval of pictures: No fixed numbers per ontology; the general rule 'never worse than center-to-center' and your approved pictures decide.
- Must match your hand-made layout: For ACME B L4, the ends must also lie close to where you put them in the screenshot. Strict, and your places are only known from the picture.

**A:** "These numbers plus your approval (Recommended)"
**Effect:** Upper limits per ontology level, the rule "never worse than center-to-center", and approval of the pictures become acceptance criteria.

### 2026-12-20 · spec · Q12
**Asked by:** Claude
**Q:** [spec · approval] Do you approve spec 0002 (Center-to-center improved), including the defaults I chose: the tie-breaker order (5 units from shapes, 12 units between ends, fewer crossed edges, closest to center-to-center), edges inside ontology frames stay untouched by 'Layout Edges', and containment is judged by position and size?
**Options offered:**
- Approve: The spec becomes 'approved', the idea 'specified', and the indexes are updated. Nothing is committed. Next step: /plan 0002 in a fresh session.
- Approve, but also move edges inside frames: As above, but the new algorithm also lays out edges inside ontology frames. This changes a rule of spec 0001 for this algorithm, and the tester has to change too.
- Change something first: Tell me what to change; the spec stays a draft until you approve it.

**A:** "Approve"
**Effect:** Spec 0002 is `approved`, idea 0002 is `specified`.

### 2026-12-20 · plan · Q13
**Asked by:** Claude
**Q:** [plan · spec correction] Spec 0002 contradicts itself about an edge from a shape to the frame around it. AC-6 says the edge must avoid the other shapes in that frame, but the definition of "crossed shape" says shapes lying completely inside one of the edge's own two shapes never count, so it would run through them. Shall I correct the definition? None of the ACME diagrams has such an edge outside a frame, so the agreed limits stay the same.
**Options offered:**
- Correct the definition (Recommended): For an edge between a shape and the frame around it, the other shapes in the frame count as crossed, so the edge avoids them. For an edge that arrives at a frame from outside, the frame's contents still don't count.
- Change AC-6 instead: The definition stays. An edge to the surrounding frame stays center-to-center, even if it runs through another shape in the frame, and AC-6 loses that case.

**A:** "Correct the definition (Recommended)"
**Effect:** The term "crossed shape" in the spec has this exception; AC-6 stays.

### 2026-12-20 · plan · Q14
**Asked by:** Claude
**Q:** [plan · plan approval] Do you approve the plan for spec 0002, including ADR-1006? The new algorithm tries many straight lines between evenly spaced places on the two outlines and takes the best one. My throwaway prototype met all the ACME limits (0, 0, 0, 0 and 0, 0, 1, 7) and took about 430 ms at first and 375 ms after that for 200 shapes and 300 edges (limit 500 ms). One limitation: because it only tries a fixed number of places, it missed 8 of 170 very narrow (4-unit) gaps; such an edge keeps its crossing but never gets worse than center-to-center. ADR-1006 lets algorithms see the routes of the other edges and route edges with a hand-placed end; existing callers keep working.
**Options offered:**
- Approve: The plan becomes 'approved', ADR-1006 'accepted' and the idea 'planned'; the indexes are updated. Nothing is committed. Next step: /implement 0002 in a fresh session, with 8 tasks.
- Approve, but find narrow gaps too: As above, but the search also tries lines past the corners of the shapes in between. That found all 170 gaps, but took 688 ms, so it needs extra speed work to stay under 500 ms.
- Change something first: Tell me what to change; the plan stays a draft until you approve it.

**A:** "Approve"
**Effect:** Plan 0002 and ADR-1006 are accepted, idea 0002 is `planned`. "Fewest crossed shapes" means fewest among the places tried.

### 2026-12-20 · implement · Q15
**Asked by:** Claude
**Q:** [implement · layout approval] Do you approve the pictures of the new "Center-to-center improved" layouts? To look at them, open `libs/edge-layouter/tests/layouts/pictures.html` (new ones come first). Once approved, they are stored as the expected layouts, and later changes to the algorithm are tested against them. There are 13 new layouts: all 12 test diagrams with the new algorithm, plus the new diagram `ontology-acme-b-l4` (the diagram of your screenshot) with plain center-to-center as well. Only three diagrams differ from center-to-center: `ontology-acme-b-l4` (8 of 38 edges moved, crossed shapes 18 -> 0), `ontology-grid` (4 of 18 edges moved, crossed shapes 8 -> 0) and `nested-containers` (1 of 10 edges moved, crossed shapes 1 -> 0). The other nine look exactly as with center-to-center. I looked at the new pictures of these three and saw no edge running through a shape it should avoid. In `ontology-acme-b-l4`, the odd loop from LAB_to_DEV to DEV_to_ACC is the stored route of an edge inside a frame, which the layout leaves alone.
**Options offered:**
- Approve all 13 (Recommended): I log the answer, store exactly these 13 layouts with the `approve` command, and continue with the last task (README, metrics, whole quality gate).
- Approve some: Name the diagrams that are fine and say what is wrong with the others. I store only the approved ones and work on the rest, so T6 stays open.
- Change something first: Say what should look different. Nothing is stored. If it contradicts the spec, the spec changes first.

**A:** "Change something first", and then:

> "center-to-center improved" avoids nodes nicely.
>
> Let's modify spec 0002.
>
> Move the edges along the sides of the source/target shapes if it reduces the number of crossing between edges too.
>
> e.g.: the LAB environment has 3 incoming edges which cross eachother in the pasted screenshot below.
> The improvement shall eliminate those unneccessary edge-crossings.

The screenshot is the picture of `ontology-acme-b-l4` with the new algorithm. The three edges to LAB come from CollectiveLabBudget, EngineerLabBudget and PlatformResource.
**Effect:** No layout is approved or stored. Reducing crossings between edges becomes a requirement, which replaces the answer to Q4 and changes FR-2, FR-5 and a non-goal of the spec.

### 2026-12-20 · implement · Q16
**Asked by:** Claude
**Q:** [implement · spec change approval] Do you approve this change to spec 0002, and the matching change to its plan? You asked that edges also move when that removes crossings between edges. This replaces your earlier answer that edge crossings are only a tie-breaker (Q4). I checked your example in the data. The three edges to LAB come from CollectiveLabBudget, EngineerLabBudget and PlatformResource. They cross each other only because the new algorithm moved them; with plain center-to-center they don't. Proposed rules:
1. Which edges move: an edge moves if it then crosses fewer shapes, or equally many shapes and fewer edges. So edges that cross no shape can now move too.
2. Order: fewest crossed shapes, then fewest crossed edges, then ends at least 4 units apart (new, so that arrowheads don't cover each other), then 5 units from other shapes, then 12 units between ends, then closest to center-to-center. With edge crossings last in this order, a trial did not fix LAB.
3. What stays: edges inside frames, loops and hand-placed ends while dragging. Lines stay straight, so some crossings remain.

A throwaway trial gave these numbers of edge crossings (the last row would become the limits in the tests; the numbers of crossed shapes stay the same):

| | ACME B L1 to L4 | ACME v4.0 L1 to L4 |
|---|---|---|
| Center-to-center | 0, 2, 7, 20 | 0, 1, 61, 77 |
| New algorithm today | 0, 0, 4, 22 | 0, 1, 65, 81 |
| With this change | 0, 0, 3, 17 | 0, 0, 48, 68 |

At LAB none of the three edges cross, and their ends are about 12 units apart. In ACME B L4, 10 of 38 edges differ from center-to-center instead of 8; in ACME v4.0 L4, 13 of 68 instead of 5. One risk: the trial took 700 ms for 200 shapes and 300 edges, and your limit is 500 ms. I expect to get below that with faster code, but haven't shown it yet. The fallback is one round of improvements instead of two (476 ms in the trial, 49 instead of 48 crossings in ACME v4.0 L3). I would ask you before changing a limit.
**Options offered:**
- Approve (Recommended): Spec and plan become "approved" again with these rules and limits. I build it test-first, redraw the pictures and ask you to approve the layouts.
- Approve, but only for edges that share a shape: Edges move only to remove crossings with edges that start or end at the same shape, as at LAB. Fewer edges move (8 of 38 in ACME B L4) and it is faster (about 360 ms in the trial), but more crossings stay: 19 instead of 17 in ACME B L4, and 78 instead of 68 in ACME v4.0 L4.
- Change something first: Say what should be different, for example the order in rule 2. Spec and plan stay drafts.

**A:** "Approve (Recommended)"
**Effect:** Spec and plan are `approved` with the change. The last row of the table is the limit in AC-5. Task T9 does the work. The layouts are not approved yet.

### 2026-12-20 · implement · Q17
**Asked by:** Claude
**Q:** [implement · layout approval, second round] Do you approve the redrawn pictures of "Center-to-center improved"? Edges now also move to avoid crossing each other. To look at them, open `libs/edge-layouter/tests/layouts/pictures.html`. Once approved, they are stored as the expected layouts, and later changes are tested against them. The three edges to LAB no longer cross each other or any shape; their ends are about 12 units apart. There are 13 new layouts: all 12 test diagrams with the new algorithm, plus `ontology-acme-b-l4` with plain center-to-center. Four diagrams differ from center-to-center; the other eight look exactly the same:

| Diagram | Edges moved | Crossed shapes | Edge crossings: center-to-center | Edge crossings: your last picture | Edge crossings: now |
|---|---|---|---|---|---|
| `ontology-acme-b-l4` | 10 of 38 | 18 -> 0 | 20 | 22 | 17 |
| `ontology-grid` | 4 of 18 | 8 -> 0 | 2 | 0 | 0 |
| `ontology-frames` | 1 of 22 | 0 -> 0 | 1 | 1 | 0 |
| `nested-containers` | 1 of 10 | 1 -> 0 | 0 | 0 | 0 |

Please check two places where an edge no longer crosses another one but now runs very close to it: in `ontology-frames`, the arrow from PlatformResource to the Environment frame ends almost on the line from AcmeAnalyticalPlatform to LAB; in `ontology-acme-b-l4`, the edge from ProductTeam to AcmeAnalyticalPlatform runs close beside the edge from PlatformService to PlatformTeam. The approved rules set no distance between an end and another edge's line. Speed: about 300 ms for 200 shapes and 300 edges in the first run (limit 500 ms), and about 8 ms for the edges of one shape (limit 50 ms). All approved limits are met.
**Options offered:**
- Approve all 13 (Recommended): I store exactly these layouts and finish with the last task (README, metrics, whole quality gate).
- Keep edges further apart first: I propose a rule for the distance between an edge and the lines and ends of others. That changes the spec again, so you would approve the rule and then the pictures. Some crossings may come back.
- Change something else first: Say which diagram should look different and how. Nothing is stored.

**A:** "Approve all 13 (Recommended)"
**Effect:** These 13 layouts are stored as expected layouts. Edges may run close to each other.

### 2026-12-20 · review · Q18
**Asked by:** Claude
**Q:** [review-spec · FR-2 deviation] How should we handle a rare case where "Center-to-center improved" doesn't follow requirement FR-2 of spec 0002? FR-2 says an edge keeps its center-to-center route unless moving it crosses fewer shapes or fewer other edges. In 14 of 7,714 moved groups in small random diagrams, an edge stays moved although its original route would be just as good. At least part of the cause: edges that move later can make an earlier move unnecessary, and the algorithm stops after two rounds. The edge is then drawn off-center for no benefit, but crosses nothing extra. None of the stored diagrams is affected.
**Options offered:**
- Fix the code (Recommended): I add follow-up tasks: a final pass that returns such edges to their original route, tests for it and for the 4-unit distance, and the plan text cleanup. The spec stays open until they are done. The final pass costs some speed (now about 300 ms of 500 ms). If an approved layout changes, you are asked again.
- Accept it in the spec: FR-2 gets a sentence that allows this rare case. The code stays as it is. I add follow-up tasks only for the two missing tests and the plan text cleanup.

**A:** "Fix the code (Recommended)"
**Effect:** Tasks T10 and T11 are added. FR-2 is unchanged, and the spec stays `approved` until they are done.

### 2026-12-20 · review · Q19
**Asked by:** Claude
**Q:** [review-spec · FR-3 deviation] How should we handle rare cases where "Center-to-center improved" doesn't fully follow requirement FR-3 of spec 0002? FR-3 says a group (an edge, or parallel edges between the same two shapes) also moves if it then crosses fewer other edges and no more shapes. The search stops after two rounds, so in 32 of 2,000 random diagrams a group stays where it is although moving it alone would remove a crossing. None of the 19 stored diagrams is affected. With 40 rounds instead of 2, crossings fell by only 0.3% (52,750 to 52,593).
**Options offered:**
- State the limit in the spec (Recommended): FR-3 gets a sentence: the search is limited to keep it fast, so in rare cases an avoidable edge crossing can remain. The algorithm and its speed stay as they are.
- Search further in the code: I add a task: more rounds until no single group can improve, within the speed limits (now about 340 of 500 ms). Extra time is not measured yet. If an approved layout changes, you are asked again.

**A:** "State the limit in the spec (Recommended)"
**Effect:** FR-3 names the limit. The code stays as it is.

### 2026-12-20 · review · Q20
**Asked by:** Claude
**Q:** [review-spec · FR-7 gap] What should happen to an edge between a shape and the frame around it when the shape is so close to the frame's border that center-to-center draws a loop? "Center-to-center improved" keeps that loop, as the approved plan says. But FR-7 of spec 0002 only names loops from a shape to itself, or between shapes that overlap or touch. The reviewer found this by reading the code, not from a failing example.
**Options offered:**
- Name the case in the spec (Recommended): FR-7 also lists loops between a shape and the frame around it. The code stays as it is.
- Let these edges move: I add a task: such an edge may become a straight line to another part of the frame if it then crosses fewer shapes or edges. If an approved layout changes, you are asked again.

**A:** "Name the case in the spec (Recommended)"
**Effect:** FR-7 names the case. The code stays as it is. The other findings of this review become task T12, and the spec stays `approved` until it is done.

### 2026-12-20 · review · Q21
**Asked by:** Claude
**Q:** [review-spec · AC-16 fails] How should we handle the speed limit of "Center-to-center improved" (spec 0002)? AC-16 says: with 200 shapes and 300 edges, laying out takes at most 500 ms and one drag step at most 50 ms. The test measures one random diagram, which passes (336-359 ms). But 1 of 40 random diagrams of that size is slightly too slow: 509-541 ms for the first layout and 50-56 ms for a drag step of its slowest shape.
**Options offered:**
- Speed up the code (Recommended): I add a task: find out why this diagram is slow and make the search faster without changing any route, and add this diagram to the speed test. The spec stays as it is. How much can be gained is not measured yet; if it isn't enough, you are asked again.
- Use the plan's fallback values: I add a task: the search tries fewer places (N = 12, M = 16), as the plan foresees above 400 ms. Routes can get slightly worse, AC-5 must be checked again, and you must approve any stored layout that changes. Not yet measured on the slow diagram.
- Name a reference diagram in the spec: AC-16 then applies to the diagram the test measures, and the spec says that rare diagrams of this size can take slightly longer. The code stays as it is.

**A:** "Speed up the code (Recommended)"
**Effect:** Task T13 is added. AC-16 is unchanged, and the spec stays `approved` until the follow-up tasks are done.

### 2026-12-20 · review · Q22
**Asked by:** Claude
**Q:** [review-spec · AC-7 gap] Should spec 0002 say that the search can miss a very narrow gap? AC-7 says an edge uses a gap of 4 units between shapes if it is the only way through. The approved plan says the search missed 8 of 170 such gaps, which you accepted in idea Q14, but the spec doesn't mention it.
**Options offered:**
- State the limit in the spec (Recommended): The spec gets a sentence: the search is limited to keep it fast, so in rare cases it misses a very narrow gap. The code stays as it is.
- Search more finely in the code: I add a task: find these gaps too. This costs speed, which is already over the limit in rare cases, and approved layouts may change.

**A:** "State the limit in the spec (Recommended)"
**Effect:** FR-3 names the limit. The code stays as it is. The missing tests found by this review become task T14.

### 2026-12-20 · review · Q23
**Asked by:** Claude
**Q:** [review-spec · FR-5 deviation] How should spec 0002 treat rare cases where "Center-to-center improved" misses a better place for an edge's ends? FR-5 prefers places where ends are at least 4 units, and then 12 units, from other ends. The review searched 11,609 moved groups again: 33 could have had fewer ends within 4 units of another, and 51 more could have done better on the 12-unit distance, with equally few crossings. None is in the 19 stored diagrams. The likely cause, not traced, is the limit of two search rounds. All acceptance criteria pass, but the spec names this limit only for edge crossings and narrow gaps.
**Options offered:**
- State the limit in the spec (Recommended): FR-5 gets a sentence: the search is limited to keep it fast, so in rare cases a better place for the ends is missed. The code stays as it is.
- Search more in the code: I add a task to find these places too. This costs speed (248-364 ms of the allowed 500 ms, 28-29 ms of the allowed 50 ms per drag step), and approved layouts may change, which you would have to approve again.

**A:** "State the limit in the spec (Recommended)"
**Effect:** FR-5 names the limit. The code stays as it is.

### 2026-12-20 · review · Q24
**Asked by:** Claude
**Q:** [review-spec · missing tests] Should spec 0002 get one more task for rules that no test protects? All 19 acceptance criteria pass, but the review found 5 rules in the edge layouter's code that can be removed or changed without a test failing. The most important: a moved group that crosses no edge may still improve its ends; without it, 560 of 4,000 random layouts change. Also, one part of AC-4 (no more edge crossings than when only shapes are avoided) is tested on random diagrams only; the review checked by hand that it holds on the stored ones.
**Options offered:**
- Add a task for all (Recommended): Task T16 adds tests for the 5 rules and the AC-4 check on stored diagrams, without changing the algorithm. The spec stays approved until it is done and reviewed again.
- Only the most important: Task T16 covers only the rule about moved groups and the AC-4 check on stored diagrams. The other 4 rules stay without their own test. The spec stays approved until it is done.
- Accept the gaps: No new task. A later change could break these rules unnoticed. If FR-5 needs no code change either, the spec becomes implemented and the idea done now.

**A:** "Add a task for all (Recommended)"
**Effect:** Task T16 is added. The spec stays `approved` until it is done.

### 2026-12-20 · review · Q25
**Asked by:** Claude
**Q:** [review-spec · missing tests] How should spec 0002 (Center-to-center improved) be finished? All 19 acceptance criteria pass and no wrong behaviour was found, but this sixth review found two more rules that no test protects. (1) An edge whose two ends were both placed by hand is never re-routed: without this rule, 980 of 17,327 such random edges change their route, so hand-placed ends can move. (2) Squeezed parallel edges never get further apart than they started: without this rule, 53 of 4,000 random layouts change, and 11 of those cross more shapes.
**Options offered:**
- Add a task, then finish (Recommended): Task T17 adds tests for both rules, without changing the algorithm. Once its tests and the quality gate pass, the spec becomes implemented and the idea done, without another full review.
- Add a task, then review again: Task T17 adds tests for both rules. The spec stays approved until a seventh full review has passed, which may again find rules without a test.
- Accept the gaps: No new task. The spec becomes implemented and the idea done now. A later change could break these two rules unnoticed.

**A:** "Add a task, then finish (Recommended)"
**Effect:** Task T17 is added. When it is done and the gate passes, the spec becomes `implemented` and the idea `done`, without another full review.
