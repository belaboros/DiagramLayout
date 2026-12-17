# ADR-1002: Offer edge layout as functions on plain data, with a registry of algorithms

- **Status:** accepted
- **Scope:** system (public interface of the library `edge-layouter`)
- **Date:** 2026-12-17
- **Related:** [spec 0001](../../specs/0001-edge-layouter/spec.md) (FR-1, FR-2, FR-6 to FR-8), [ADR-1000](1000-two-libraries-and-one-app-for-edge-layout.md)

## Context
Applications that know nothing about this repo should be able to use the library, in the browser and in Node. More algorithms will follow, each from its own idea, and the tester must offer them without being changed. Inside the monorepo the library should be usable straight from its TypeScript source, while other projects need compiled JavaScript with type definitions.

## Decision
- **Plain data in, plain data out.** `layoutEdges` and `rerouteEdges` take shapes and edges as plain objects and return the points per edge id. They change nothing and keep no state between calls. Invalid input throws an error that names the element.
- **Common work around the algorithm.** The library checks the input and handles edges to keep and placed ends. An algorithm is an object with an id, a name and one function that computes routes.
- **A registry.** Algorithms are registered with `registerAlgorithm` and listed with `listAlgorithms`. The built-in ones are registered when the library is loaded.
- **Containment by geometry.** Whether a shape lies inside another is decided from their boxes. The caller decides which edges to keep, for example those inside a frame.
- **Rounding.** Coordinates are rounded to 0.01, so results are equal on every machine.
- **Package.** `package.json` exports the compiled `dist/` by default and the TypeScript source under the extra condition `source`, which only this repo's tools switch on. `npm pack` builds the installable file.

## Alternatives considered
| Option | Pros | Cons | Why not chosen |
|--------|------|------|----------------|
| A layouter object created with a list of algorithms | No module-level state | Every application has to pass the list on; the tester would name algorithms | Works against "no change to the tester" |
| One exported function per algorithm | Smallest interface | No list for a menu; checks and placed ends repeated | Fails FR-2 |
| Pass the editor's diagram | No conversion | Ties the library to the editor | Contradicts FR-8 |
| Build the library before every use in the repo | One way to load it | A build step before each test and type check | Slower, and stale builds mislead |

## Consequences
- **Positive:** easy to test and to call; a new algorithm is one file.
- **Negative / trade-offs:** the registry is shared state, so tests that register an algorithm must remove it again (`registerAlgorithm` returns a function for that); TypeScript, Vite and Vitest need the `source` condition in their configuration.
- **Follow-up:** the package check of AC-8 installs the packed file outside the repo, where `source` is off.
