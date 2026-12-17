# ADR-1000: Split edge layout into two libraries and one app, although the editor library has only one user

- **Status:** accepted
- **Scope:** system
- **Date:** 2026-12-17
- **Related:** idea and [spec 0001](../../specs/0001-edge-layouter/spec.md) (FR-8, FR-9, idea Q1, Q14, Q16), [ADR-0015](0015-libraries-in-libs-folder.md)

## Context
Spec 0001 asks for a way to lay out the edges of a diagram that any TypeScript application can use, and for an application to try out and compare layouts. The drawing and editing code for that application comes from the ontology diagram editor in the OntologyTools repository.

The repo's rule ([libs/README.md](../../../libs/README.md)) is to create a library only when at least two units need the code now. `edge-layouter` meets it: the app and the editor code both use it, and other repositories should be able to. The extracted editor code does not: only `layout-tester` uses it today. The user was offered "one library and one app" and chose a separate editor library.

## Decision
We will create three units:
- `libs/edge-layouter`: computes edge routes. Depends on nothing in this repo and on no browser or user interface API.
- `libs/diagram-editor`: draws and edits diagrams. May use `edge-layouter`.
- `apps/layout-tester`: opens diagrams and offers the toolbar, files and server. May use both.

`diagram-editor` is an accepted exception to the "two users" rule. The rule itself stays. The OntologyTools code is copied once; that repository is not changed and nothing is kept in step.

## Alternatives considered
| Option | Pros | Cons | Why not chosen |
|--------|------|------|----------------|
| Editor code inside the app, one library | Follows the rule; less packaging | Another application can't embed the editor without taking the tester apart | The user chose a reusable editor (idea Q1) |
| One library with routing and editor | Fewer units | Every user of the routing gets a user interface framework | Contradicts FR-8 |
| Publish from OntologyTools and use it here | One copy | Changes the other repository, which is a non-goal | Idea Q16 |

## Consequences
- **Positive:** the routing can be used and tested alone; the editor can be embedded elsewhere; the boundary checker enforces both.
- **Negative / trade-offs:** the editor library's interface is shaped by one user and may change when a second one arrives; two copies of the editor code exist in two repositories.
- **Follow-up:** `/scaffold` the three units, set `mayDependOn` and `public` in the root `components.json`, fill sections 1 and 2 of `architecture.md`.
