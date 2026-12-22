# 0008 · Orthogonal option for Layout Edges

- **Status:** in-progress
- **Scope:** system
- **Captured:** 2026-12-22
- **Spec:** [0008-orthogonal-edges](../specs/0008-orthogonal-edges/spec.md) (approved) · [plan](../specs/0008-orthogonal-edges/plan.md) (approved), ADR-1014

## Original idea

> Let's add a third option to "Layout Edges": "orthogonal"
> which uses right-angled & rounded bends by default.

A follow-up to [idea 0007](0007-layout-nodes.md), which left right-angled routes after moving a shape by hand out of scope.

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

### 2026-12-22 · spec · Q1
**Asked by:** user
**Q:** Double check that elkjs cannot layout only edges.
**Options offered:** none
**A:** Confirmed for elkjs 0.12.2, by running each of its 12 algorithms on a small diagram. Those that give right-angled routes around shapes move the shapes, also with all interactive options on; "stress" with fixed shapes keeps them but draws slanted lines; "fixed" needs the routes as input. ELK for Java has Libavoid, which routes edges only, but elkjs reports it as not found. `libavoid-js` is a separate package with the same router (not tried).
**Effect:** The spec names the check, and `libavoid-js` as the alternative to an algorithm of our own.

### 2026-12-22 · spec · Q2
**Asked by:** Claude
**Q:** [spec · clarifying question] After "Layout Nodes", should "Orthogonal" become the ticked option in "Layout Edges"? I recommend yes.
**Options offered:** free text (recommended: yes)
**A:** yes, I accept 1, 2, and 3. compare libavoid-js to our own algorithm.
**Effect:** FR-10 stays as drafted; the open question is closed.

### 2026-12-22 · spec · Q3
**Asked by:** Claude
**Q:** [spec · approval] Do you approve how "Orthogonal" should behave? The choice of algorithm stays open until the comparison.
**Options offered:** free text
**A:** yes, I accept 1, 2, and 3. compare libavoid-js to our own algorithm.
**Effect:** Spec 0008 approved; idea set to specified. The plan chooses the algorithm after the comparison.

### 2026-12-22 · spec · Q4
**Asked by:** Claude
**Q:** [Claude] May I download libavoid-js 0.5.0 from npm (about 1 MB) into a temporary folder outside the repository, to compare it with a first version of our own?
**Options offered:** free text
**A:** yes, I accept 1, 2, and 3. compare libavoid-js to our own algorithm.
**Effect:** Both are compared on the ACME diagrams, outside the repository.

### 2026-12-22 · plan · Q5
**Asked by:** Claude
**Q:** [plan · plan approval] Do you approve plan 0008 with our own algorithm, its 9 tasks and ADR-1014? After your yes I'll build it on the branch `claude/project-thread-zqackf`, without publishing a release.
**Options offered:** free text (with a comparison of our own algorithm and libavoid-js)
**A:** I approve the plan
**Effect:** Plan 0008 approved; ADR-1014 accepted; implementation started.

### 2026-12-22 · implement · Q6
**Asked by:** Claude
**Q:** [implement · picture approval] Do you approve these layouts, so that I store the "Orthogonal" layouts of the 12 test diagrams as the approved ones in DiagramLayout?
**Options offered:** free text (with pictures of the 12 test diagrams and of ACME B level 3 and ACME levels 3 and 4)
**A:** yes, I approve them.
**Effect:** The 12 layouts are stored in `libs/edge-layouter/tests/layouts/expected/orthogonal/` with `npm run approve`.
