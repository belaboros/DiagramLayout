# Spec 0009 · Layout Nodes for applications with their own toolbar

- **Status:** implemented
- **Scope:** system (library `diagram-editor`)
- **Idea:** [0009-layout-nodes-for-own-toolbars](../../ideas/0009-layout-nodes-for-own-toolbars.md)
- **Last updated:** 2026-12-23

## Problem
An application that uses the canvas component `DiagramEditor` with its own toolbar can call every edit of the library, but not "Layout Nodes": only `createEditor` can run it. OntologyTools' ontology editor is such an application. It also runs ELK in a Web Worker already, and `elkLayouter` would load a second ELK on the page's main thread.

## Goals
- Such an application can offer "Layout Nodes" with the same options, texts and results as the built-in item.
- Version 0.3.0 of both packages, with specs 0007 to 0009.

## Non-goals
- Any change for applications that use `createEditor`, `mount` or `Editor`.

## Functional requirements
| ID   | Requirement | Priority |
|------|-------------|----------|
| FR-1 | `diagram-editor` exports `layOutNodes`, the function behind the built-in item. | must |
| FR-2 | It exports what a host needs around it: the default options, the four option groups with their texts, the direction that "Automatic" means for a pane, and the radius of rounded bends. | must |
| FR-3 | `elkLayouter` takes an ELK instance of the host and then loads none itself. | must |
| FR-4 | Nothing else changes for hosts. Both packages get the version 0.3.0. | must |

## Acceptance criteria
- [x] AC-1 (FR-1): `layOutNodes` gives the same diagram as the item "Layout Nodes" with the same options.
- [x] AC-2 (FR-2): "Automatic" is right in a pane of 1800 × 1000 and down in one of 1600 × 1000.
- [x] AC-3 (FR-2): the option groups are Direction, Edges, Frame content and Grid content, each with its default first.
- [x] AC-4 (FR-3): a given ELK gets the graph.
- [x] AC-5 (FR-4): the existing tests of the library pass unchanged, and `node tools/release/check-versions.mjs` passes.

## Open questions
_None._
