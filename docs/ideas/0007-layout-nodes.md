# 0007 · Layout Nodes button

- **Status:** specifying
- **Scope:** system
- **Captured:** 2026-12-22
- **Spec:** [0007-layout-nodes](../specs/0007-layout-nodes/spec.md) (draft)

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
