# 0008 · Orthogonal option for Layout Edges

- **Status:** specifying
- **Scope:** system
- **Captured:** 2026-12-22
- **Spec:** [0008-orthogonal-edges](../specs/0008-orthogonal-edges/spec.md) (draft)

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
