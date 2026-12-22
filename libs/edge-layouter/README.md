# edge-layouter

Computes the routes of a diagram's edges from plain shapes and edges, with interchangeable algorithms. It only calculates: no user interface, no dependencies, and it works in browsers and in Node.

## Install

```sh
npm install @diagram-layout/edge-layouter
```

It is an ES module with type definitions and no dependencies; it needs no build step of its own. Licence Apache-2.0. It is released together with [@diagram-layout/diagram-editor](https://www.npmjs.com/package/@diagram-layout/diagram-editor), always at the same version. Versions stay below 1.0.0 for now: a change that breaks callers raises the minor version (0.1 → 0.2) and is named in the release notes.

Inside the [DiagramLayout](https://github.com/belaboros/DiagramLayout) repo, list `edge-layouter` in the unit's `mayDependOn` in the root `components.json` and `@diagram-layout/edge-layouter` in its `package.json`; no build is needed there.

## Use

```ts
import { layoutEdges, type LayoutInput } from "@diagram-layout/edge-layouter";

const diagram: LayoutInput = {
  shapes: [
    { id: "a", x: 0, y: 0, w: 100, h: 40, outline: { kind: "rect", radius: 0 } },
    { id: "b", x: 200, y: 0, w: 100, h: 40, outline: { kind: "ellipse" } },
  ],
  edges: [{ id: "a-b", source: "a", target: "b" }],
};

const routes = layoutEdges(diagram, { algorithm: "center-to-center" });
console.log(JSON.stringify(routes)); // {"a-b":[[100,20],[200,20]]}
```

`x` and `y` are the top-left corner of a shape, and `y` grows downwards. An outline is a `rect` with a corner `radius`, a `pill`, an `ellipse` or a `diamond`. A route is the list of points from source to target. The input is never changed, and the same input always gives the same routes.

| Function | What it does |
|----------|--------------|
| `listAlgorithms()` | The `id` and `name` of each algorithm, for example for a menu, and `rightAngled: true` if it only draws horizontal and vertical stretches |
| `layoutEdges(input, options)` | Routes all edges; placed ends are ignored |
| `rerouteEdges(input, shapeIds, options)` | Routes only the edges of these shapes, for example after they moved; placed ends stay |
| `attachEnds(input, edgeId)` | Keeps the bend points of one edge and fits its ends to its shapes again |
| `nearestEnd(point, shape)`, `pointOfEnd(end, shape)` | From a point to the nearest place on the outline, and back |
| `registerAlgorithm(algorithm)` | Adds your own algorithm; returns a function that removes it again |

| Algorithm | What it does |
|-----------|--------------|
| `center-to-center` | One straight line between the centres of two shapes, from outline to outline. Parallel edges lie side by side; a loop replaces a line that wouldn't be visible |
| `center-to-center-improved` | The same, but an edge moves its ends along the outlines if it then crosses fewer shapes, or as many shapes and fewer edges. Edges stay straight, so some crossings can remain |
| `orthogonal` | Horizontal and vertical stretches that go around shapes where there is a way, with few bends and few crossings. Edges side by side are 12 apart (`parallelGap`) where there is room. The points are the sharp corners; round them when you draw |

- **Options:** `algorithm` (an id), `parallelGap` (distance between edges that connect the same two shapes, 12 by default) and `keep` (ids of edges that must stay as they are; these need `points`).
- **Placed ends:** an edge's `placed: { source: { side: "top", at: 0.25 } }` fixes that end at a quarter of the top side.
- **Your own algorithm** gets the checked `shapes`, the `edges` it must route, and two lists of edges with their `points` ([ADR-1006](https://github.com/belaboros/DiagramLayout/blob/main/docs/architecture/adr/1006-give-algorithms-the-routes-around-them.md)). `fixed` holds edges that this call doesn't change. `connected` holds edges with a placed end and their default route; return another route for them only if placed ends stay where they are. Both are more complete if you pass the present `points` of all edges to `rerouteEdges`.
- **Invalid input** throws a `LayoutInputError`, whose `elementId` names the element. You never get a partial result.

## Work on it

`mayDependOn` is empty: this library uses no other unit of the repo. Every app and library that lists `edge-layouter` in its `mayDependOn` is affected by a change here; a breaking change of the interface needs a root ADR. Decisions: [ADR-1002](https://github.com/belaboros/DiagramLayout/blob/main/docs/architecture/adr/1002-edge-layouter-as-plain-data-functions-with-a-registry.md) (interface and package), [ADR-1003](https://github.com/belaboros/DiagramLayout/blob/main/docs/architecture/adr/1003-expected-layouts-change-only-through-an-approve-command.md) (expected layouts).

| Need | Command, from the repo root |
|------|-----------------------------|
| Tests | `npx vitest run libs/edge-layouter` |
| Draw changed layouts, old beside new | `npm run pictures -w libs/edge-layouter` |
| Check the package file: installs it outside the repo and runs the example above in Node and in a browser | `npm run check:package -w libs/edge-layouter`; once before: `npx playwright install chromium` |
