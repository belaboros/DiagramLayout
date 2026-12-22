# 0007 · Layout Nodes button

- **Status:** in-progress
- **Scope:** system
- **Captured:** 2026-12-22
- **Spec:** [0007-layout-nodes](../specs/0007-layout-nodes/spec.md) (approved) · [plan](../specs/0007-layout-nodes/plan.md) (approved), ADR-1013

## Original idea

> Let's add a "Layout Nodes" button to the DiagramLayout application:
>
> * between the current "Open" button and the "Layout Edges" button.
> * use the elkjs Sugiyama-style to layout both the nodes and the edges
> * use the default what you used in the prototype here
> * add options to a drop-down button to the right-side of the "Layout Nodes" button
>    * direction
>    * Edges: right-angled routes with bends
>    * Frame-content: do-not-change | re-layout
>    * Grid-content: do-not-change | re-layout
>    * NOTE: I prefer (slightly) rounded bends

"The prototype" is the UserManual2Ontology workbench in OntologyTools (`prototypes/usermanual2ontology-workbench/src/graph.ts`, not committed there on 2026-12-22). Its ELK options are listed in the spec under "Defaults from the prototype".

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
**Asked by:** Claude
**Q:** [spec · clarifying question] When grid content is set to re-layout, may the columns and rows change their order, so that the edges to them cross less? I recommend yes, because otherwise the option could only shrink the grid and spread its bars evenly.
**Options offered:** free text (recommended: yes)
**A:** yes, I approve point 1 and 2.
**Effect:** FR-9 stays as drafted; the open question is closed.

### 2026-12-22 · spec · Q2
**Asked by:** Claude
**Q:** [spec · approval] Do you approve spec 0007 with these defaults and this limit? (Defaults: automatic direction, right-angled edges with slightly rounded bends, frame and grid content do-not-change, options apply on "Layout Nodes", one Undo, other applications opt in. Limit: edges of a shape moved by hand afterwards lose their right angles.)
**Options offered:** free text
**A:** yes, I approve point 1 and 2.
**Effect:** Spec 0007 approved; idea set to specified.

### 2026-12-22 · plan · Q3
**Asked by:** Claude
**Q:** [plan · plan approval] Do you approve plan 0007 with its 10 tasks and ADR-1013, including adding elkjs from npm? After your yes I'll build all 10 tasks on the branch `claude/project-thread-zqackf`, without publishing a release.
**Options offered:** free text
**A:** I approve it.
**Effect:** Plan 0007 approved; ADR-1013 accepted; implementation started.
