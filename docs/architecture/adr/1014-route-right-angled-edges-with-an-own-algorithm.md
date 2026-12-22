# ADR-1014: Route right-angled edges with an algorithm of our own, and let algorithms say that their routes are right-angled

- **Status:** proposed
- **Scope:** system (public interface of the library `edge-layouter`, used by `diagram-editor`)
- **Date:** 2026-12-22
- **Related:** [spec 0008](../../specs/0008-orthogonal-edges/spec.md), [ADR-1002](1002-edge-layouter-as-plain-data-functions-with-a-registry.md), [ADR-1006](1006-give-algorithms-the-routes-around-them.md), [ADR-1013](1013-lay-out-nodes-through-a-function-the-host-passes.md)

## Context
Spec 0008 asks for right-angled routes around shapes that stay in place. elkjs can't compute them. libavoid-js is an established router for exactly this, as WebAssembly. `edge-layouter` answers synchronously, has no dependencies, and is built into applications outside this repo. The editor must also know which algorithms want rounded bends and a new route when an end is moved, without knowing their names.

## Decision
- `edge-layouter` gets its own algorithm `orthogonal`: a search on the lines beside and between the shapes, followed by spreading parallel stretches.
- An `Algorithm` may have `rightAngled: true`, and `listAlgorithms()` passes it on. `diagram-editor` rounds the bends of such routes, re-routes an edge when its end is moved, and chooses the first such algorithm after "Layout Nodes".

## Alternatives considered
| Option | Pros | Cons | Why not chosen |
|--------|------|------|----------------|
| libavoid-js 0.5.0 in `edge-layouter` | Established; less code of ours | 0.5 MB file that every host must serve; loads asynchronously; LGPL-2.1-or-later; one set of obstacles for all edges; slower in our trial | More crossed shapes and crossings on the ACME diagrams, and work for every host |
| libavoid-js behind an entry of its own, registered by the host | Hosts choose | "Orthogonal" would be missing until a host adds it | Same results; can still be added later with `registerAlgorithm` |
| The editor checks for the id `orthogonal` | No interface change | An algorithm registered by a host couldn't have rounded bends | Couples the editor to a name |

## Consequences
- **Positive:** works at once in every host, in Node and in browsers; no new licence.
- **Negative / trade-offs:** we maintain a router, and have to reach the speed limit for diagrams with many overlapping shapes ourselves.
- **Follow-up:** the READMEs of both libraries.
