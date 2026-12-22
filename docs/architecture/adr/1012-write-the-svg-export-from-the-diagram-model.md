# ADR-1012: Write the SVG export as text from the diagram model, and report it in a new `svg` field of the `command` event

- **Status:** accepted
- **Scope:** system (public interface of `diagram-editor`)
- **Date:** 2026-12-21
- **Related:** [spec 0006](../../specs/0006-export-svg/spec.md) (FR-3 to FR-10), idea 0006, [ADR-1001](1001-neutral-diagram-model-with-resolved-looks.md), [ADR-1009](1009-editor-host-api-on-a-framework-neutral-controller.md)

## Context
Spec 0006 adds a built-in "Export SVG" item to `diagram-editor`: it saves the whole diagram, as the canvas shows it, as a standalone SVG file, and tells the host the SVG text in the `command` event. OntologyTools, where the feature comes from, clones the live `<svg>` element of its canvas, removes overlays by class name and serializes the rest.

In `diagram-editor` the built-in commands run in the controller, which imports no Preact and needs no DOM (ADR-1009), so that hosts can run `run("export-svg")` through the handle and tests run without a browser. The controller does not hold the canvas element, and the canvas also holds things that must not be exported: the grid pattern, the background rectangle, the press bands of edges, selection outlines, handles and guides, and colours written as `var(--de-…)` custom properties.

The `command` event already has `detail?: CopyDetail` for "Copy for Draw.io". Hosts written in TypeScript read it without first checking the id's type (layout-tester does), so widening `detail` to a union would stop their code from compiling, while the spec says the change is additive.

## Decision
- We will write the export as a string from the neutral diagram, with a DOM-free writer `toSvg(diagram)` next to `toDrawio`, using the XML writer the draw.io copy already uses (extended with text content).
- The canvas views and the writer share one set of pure functions for what they draw: the attributes of looks (`view/look.ts`), the arrowhead markers, the outline geometry of shapes, the placement of text lines and the drawing order. Both read them, so the export cannot drift from the canvas; a test compares the two.
- The export holds only diagram content: no selection, no editor marks and no custom properties. It is framed by the content bounds plus a margin.
- The `command` event gets a new optional field `svg: { text, fileName }`, set only by `export-svg`; `detail` keeps its type.

## Alternatives considered
| Option | Pros | Cons | Why not chosen |
|--------|------|------|----------------|
| Clone the live canvas `<svg>` (as OntologyTools) | Exactly what is on screen; little new code | Needs the mounted element in the DOM-free controller; must know and strip every editor mark and `var(--de-…)`; breaks silently when the view adds a mark | Against ADR-1009; fragile |
| Render the Preact views into a detached `<svg>` and serialize it | Same components as the canvas | The controller would import Preact and need a DOM; press bands and selection must be switched off inside the views | Against ADR-1009 |
| Widen `detail` to `CopyDetail \| SvgDetail` | One field for every outcome | TypeScript hosts that read `detail` for copy no longer compile | Not additive (spec 0006) |

## Consequences
- **Positive:** export works through the handle without a mounted editor and is unit-tested without a browser; it is fast (string building) and adds no dependency; text is escaped by the XML writer, never parsed as markup.
- **Negative / trade-offs:** the views have to take their geometry from the shared helpers, so a part of `text.tsx`, `outline.tsx` and `shape.tsx` moves into plain functions. A new mark on the canvas is not exported until the writer draws it; the comparison test catches differences in what both draw.
- **Follow-up:** the package README documents the item, the File menu, the file-name option and the `svg` field; release notes name the ids `file` and `export-svg` that hosts can no longer use.
