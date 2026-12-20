# ADR-1006: Give layout algorithms the routes of the other edges, and let them route edges with placed ends

- **Status:** accepted
- **Scope:** system (public interface of the library `edge-layouter`)
- **Date:** 2026-12-20
- **Related:** [spec 0002](../../specs/0002-center-to-center-improved/spec.md) (FR-9, FR-10), [ADR-1002](1002-edge-layouter-as-plain-data-functions-with-a-registry.md), which this one extends

## Context
In ADR-1002 the library handles kept edges and placed ends around the algorithm. An algorithm sees only the edges it has to route, so it can't keep away from the ends of other edges or avoid crossing them. An edge with a placed end never reaches it, so its automatic end can't avoid shapes. "Center-to-center improved" needs both. Existing algorithms and callers must keep working.

## Decision
`RouteContext` gets two more lists of `RoutedEdge`, which is an edge with its points:

- **`fixed`:** edges that this call doesn't change and whose route is known: kept edges and, when only some edges are re-routed, all others that have `points`.
- **`connected`:** edges to route that have a placed end, each with the route the library gives them by default. An algorithm may return its own route for such an edge, and must then leave placed ends where they are. If it returns none, the default stays.

`edges` keeps its meaning: an algorithm must return a route for each of them. `layoutEdges` ignores placed ends, so `connected` is empty there. The signatures of `layoutEdges` and `rerouteEdges` don't change. A caller of `rerouteEdges` that passes the present `points` of all edges gets better results; `diagram-editor` already does.

## Alternatives considered
| Option | Pros | Cons | Why not chosen |
|--------|------|------|----------------|
| Put edges with placed ends into `edges` | One list | Every existing algorithm would move placed ends or have to handle them | Breaks algorithms registered by others |
| A flag or second function on the algorithm | Explicit opt-in | Two ways to route; the library has to merge their results | More interface for the same effect |
| Improve the routes in a step after any algorithm | Works for every algorithm | Changes the results of center-to-center, or needs an option | Spec 0002 asks for a separate algorithm |
| Let the caller pass the other routes as an option | No change to the context | `points` in the input already hold them | Two sources for one fact |

## Consequences
- **Positive:** nothing changes for existing algorithms and callers; later algorithms can also take other edges into account.
- **Negative / trade-offs:** the library trusts an algorithm to leave placed ends alone; tests check this for the built-in ones. Outdated `points` from a caller make the choice worse, but never invalid.
- **Follow-up:** export `RoutedEdge`; describe both lists in the library's README.
