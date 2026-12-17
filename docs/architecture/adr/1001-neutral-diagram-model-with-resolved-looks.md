# ADR-1001: Convert every input into one neutral diagram whose elements carry their own look

- **Status:** accepted
- **Scope:** system (the model is the public interface of `diagram-editor`)
- **Date:** 2026-12-17
- **Related:** [spec 0001](../../specs/0001-edge-layouter/spec.md) (FR-9, FR-11, FR-13, FR-27), [ADR-1000](1000-two-libraries-and-one-app-for-edge-layout.md)

## Context
The editor code we copy from OntologyTools knows only ontologies. A shape is a class, an individual or an external term. Its colours and outline come from a design guide, by kind. The source and target of an edge are read from the edge's key, which contains ontology identifiers. Frames are derived from choices spread over several files.

The tester must also show draw.io diagrams. There every element has its own colours and outline, ellipses and diamonds exist, and containers look like frames but must not protect the edges inside them.

## Decision
`diagram-editor` defines one neutral, immutable `Diagram`: shapes and edges in drawing order. Each element carries its geometry, its outline, its final look and its text. A shape has an optional parent and a role (`shape`, `frame`, `grid`, `bar`, `heading`, `container`). Rules such as "edges inside a frame stay" depend only on parents and roles.

Each input format has its own importer **in the app**, which resolves names, kinds, colours and frame members when a file is opened. The editor never sees the source format. The writer for draw.io works from the neutral diagram and is part of `diagram-editor`, because FR-9 counts copying as an editor function.

The view is built with Preact, as the copied code is.

## Alternatives considered
| Option | Pros | Cons | Why not chosen |
|--------|------|------|----------------|
| Keep the ontology model, map draw.io to a design guide | Most code copied unchanged | A guide has one look per kind, draw.io one per element; a fake kind per colour | Can't meet FR-13 |
| Two models, two views | Each format fits exactly | Every editing function written and tested twice | Duplication |
| Use the draw.io XML model as the neutral one | Copying back is simple | Style strings everywhere; frames and grids don't fit | Parsing spreads through the editor |

## Consequences
- **Positive:** a new input format needs only an importer; the editor can be embedded without ontology code.
- **Negative / trade-offs:** the copied files need real changes, not just new import paths; looks are repeated per element; what an importer drops can't be restored when copying (already a non-goal of the spec).
- **Follow-up:** header comments and README of `diagram-editor` name the origin (OntologyTools, commit `9c1f0ad`).
