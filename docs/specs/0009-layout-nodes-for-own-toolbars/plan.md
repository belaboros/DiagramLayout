# Plan 0009 · Layout Nodes for applications with their own toolbar

- **Status:** draft
- **Spec:** [spec.md](spec.md)
- **Last updated:** 2026-12-23

## Approach
Export what exists: `layOutNodes`, `DEFAULT_NODE_LAYOUT` and `BEND_RADIUS`. The rule for "Automatic" moves from the command into `node-layout/direction.ts`, so that the command and a host share it. `NODE_LAYOUT_CHOICES` is taken from the built-in items, so that the texts can't differ. No new unit or dependency, and additions only, so no ADR: [ADR-1009](../../architecture/adr/1009-editor-host-api-on-a-framework-neutral-controller.md) keeps the building blocks exported, and [ADR-1013](../../architecture/adr/1013-lay-out-nodes-through-a-function-the-host-passes.md) stays as it is.

## Verification map
| AC | Check |
|----|-------|
| AC-1 to AC-4 | `libs/diagram-editor/tests/node-layout-host.test.ts` |
| AC-5 | `npm test`, `node tools/release/check-versions.mjs`, `npm run check:release` |
