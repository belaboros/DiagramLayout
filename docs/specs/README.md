# Specs

One folder per idea that is being built: `NNNN-slug/` holds `spec.md` (what and why), `plan.md` (how) and `tasks.md` (the steps). The number matches the idea in [../ideas/](../ideas/README.md) and is unique across the repo.

**Where a spec lives depends on its scope** (ADR-0011): specs that span several apps, or change libraries, a dataset contract, the base environment or repo tooling, live here in `docs/specs/`. Specs that concern one app only live in `apps/<app>/docs/specs/`.

This table indexes **every** spec, at both levels.

| #  | Spec | Scope | Status |
|----|------|-------|--------|
| 0001 | [EdgeLayouter library and LayoutTester application](0001-edge-layouter/spec.md) | system | implemented |
| 0002 | [Center-to-center improved edge layouter](0002-center-to-center-improved/spec.md) | system | implemented |
| 0003 | [Reusable diagram editor for applications in other repos](0003-reusable-diagram-editor/spec.md) | system | implemented |
| 0004 | [Show / hide grid toggle](0004-show-hide-grid-toggle/spec.md) | system | implemented |
| 0005 | [Development workflow inside the Claude Code sandbox](0005-workflow-inside-the-claude-sandbox/spec.md) | system | implemented |
| 0006 | [Export SVG toolbar button / menu item](0006-export-svg/spec.md) | system | implemented |
| 0007 | [Layout Nodes button](0007-layout-nodes/spec.md) | system | implemented |
| 0008 | [Orthogonal option for Layout Edges](0008-orthogonal-edges/spec.md) | system | implemented |
| 0009 | [Layout Nodes for applications with their own toolbar](0009-layout-nodes-for-own-toolbars/spec.md) | system | implemented |
