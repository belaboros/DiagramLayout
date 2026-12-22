# ADR-1013: Lay out nodes through a function the host passes, and ship the ELK one behind its own entry point

- **Status:** accepted
- **Scope:** system (public interface of the library `diagram-editor`, app `layout-tester`)
- **Date:** 2026-12-22
- **Related:** [spec 0007](../../specs/0007-layout-nodes/spec.md) (FR-2, FR-14, FR-15), [ADR-1002](1002-edge-layouter-as-plain-data-functions-with-a-registry.md), [ADR-1007](1007-publish-the-libraries-to-npm-in-lockstep.md), [ADR-1009](1009-editor-host-api-on-a-framework-neutral-controller.md)

## Context
"Layout Nodes" arranges a diagram with elkjs, which is about 1.6 MB minified, while `diagram-editor` itself may not exceed 150 kB. Hosts outside this repo already use the package and must see no change, and no elkjs, unless they ask for the button. ELK also answers asynchronously, unlike the edge layouter.

## Decision
- `diagram-editor` gets the option `nodeLayouter`: a function from a plain graph (nested nodes with sizes, ports, edges, label texts, direction) to a promise of places and routes. The item "Layout Nodes" and its options exist only if the host passes it.
- Turning a diagram into that graph and the result back into a diagram, with the rules for frames and grids, is the editor's work and does not know ELK.
- The ELK function `elkLayouter()` is in the same package under a second entry point, `@diagram-layout/diagram-editor/elk`. It imports elkjs when it is first used.
- elkjs 0.12.2 is an optional peer dependency of `diagram-editor`, so npm doesn't install it for hosts that don't use the entry point. `layout-tester` has it as a normal dependency.

## Alternatives considered
| Option | Pros | Cons | Why not chosen |
|--------|------|------|----------------|
| elkjs as a normal dependency of `diagram-editor` | Nothing to pass | Every host installs 8 MB | Breaks FR-15 |
| A third library `node-layouter` | Clear separation | Only one user today; a third package in the lockstep release and its checks | The repo asks for two users before a new library |
| The ELK code in `layout-tester` | No change to the package's dependencies | Every other host writes it again | The button would not be reusable |

## Consequences
- **Positive:** existing hosts are untouched; another layout engine can be passed; the conversion is tested without ELK.
- **Negative / trade-offs:** a host that wants the button installs elkjs itself and writes one more import. elkjs is EPL-2.0 or GPL-3.0-or-later; it is used unmodified and not bundled into the published package.
- **Follow-up:** the second entry in `package.json` and in `public` of the root `components.json`; `architecture.md`; the library's README.
