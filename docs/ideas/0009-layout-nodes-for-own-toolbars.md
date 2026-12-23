# 0009 · Layout Nodes for applications with their own toolbar

- **Status:** in-progress
- **Scope:** system
- **Captured:** 2026-12-23
- **Spec:** [0009-layout-nodes-for-own-toolbars](../specs/0009-layout-nodes-for-own-toolbars/spec.md) (draft)

## Original idea

> bring the "orthogonal" edge layout and "Layout Nodes" features to OntologyTools/ontology-diagram-editor.

The part of it that concerns this repo. The ontology editor uses the canvas component `DiagramEditor` with a toolbar of its own, and 0.2.0 on npm has neither feature.

## Q&A log

### Q1 · 2026-12-23
**Question (Claude):** The ontology editor can only get "Layout Nodes" and "Orthogonal" from a new npm release of DiagramLayout. May I merge a pull request for version 0.3.0 and publish both packages to npm?

**Options offered:** Yes, the editor can move to 0.3.0, and a published version can't be fully taken back (recommended) · Not yet, the editor part is built against a local copy but can't be finished.

**Answer:** "Yes, you can create version 0.3.0 for DiagramLayout and upgrade OntologyTools to it."
