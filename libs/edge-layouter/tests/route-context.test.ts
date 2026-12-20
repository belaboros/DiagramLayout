// What an algorithm gets besides the edges it has to route (ADR-1006).
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  layoutEdges,
  registerAlgorithm,
  rerouteEdges,
  type LayoutEdge,
  type LayoutOptions,
  type PlacedEnd,
  type Point,
  type RouteContext,
  type RoutedEdge,
  type Routes,
} from "../src/index.ts";
import { shapeAt } from "./support.ts";

const a = shapeAt("a", [0, 0], [100, 60]);
const b = shapeAt("b", [300, 0], [100, 60]);
const c = shapeAt("c", [0, 300], [100, 60]);
const d = shapeAt("d", [300, 300], [100, 60]);
const TOP: PlacedEnd = { side: "top", at: 0.5 };
const line: Point[] = [
  [1.2345, 0],
  [9, 9],
];
const edges: LayoutEdge[] = [
  { id: "free", source: "a", target: "b", points: line },
  { id: "kept", source: "a", target: "b", points: line },
  { id: "placed", source: "a", target: "b", placed: { source: TOP } },
  {
    id: "other",
    source: "c",
    target: "d",
    points: line,
    placed: { source: TOP },
  },
  { id: "unknown", source: "c", target: "d" },
  { id: "one point", source: "c", target: "d", points: [[0, 0]] },
];
const input = { shapes: [a, b, c, d], edges };
const options: LayoutOptions = { algorithm: "test-context", keep: ["kept"] };

let seen: RouteContext | undefined;
let extra: Routes = {};
let unregister: () => void;
beforeEach(() => {
  extra = {};
  unregister = registerAlgorithm({
    id: "test-context",
    name: "Context",
    route: (context) => {
      seen = context;
      const routes = context.edges.map(({ id }) => [id, [[0, 0] as Point]]);
      return { ...(Object.fromEntries(routes) as Routes), ...extra };
    },
  });
});
afterEach(() => {
  unregister();
});

const idsOf = (list: readonly LayoutEdge[] = []) => list.map(({ id }) => id);

describe("the context of an algorithm", () => {
  it("has the kept edges as fixed ones when all edges are laid out", () => {
    layoutEdges(input, options);
    expect(seen?.fixed).toEqual([edges[1]]);
    expect(seen?.connected).toEqual([]);
    expect(idsOf(seen?.edges)).toEqual([
      "free",
      "placed",
      "other",
      "unknown",
      "one point",
    ]);
  });

  it("has every unchanged edge with a route as a fixed one when some are re-routed", () => {
    rerouteEdges(input, ["a"], options);
    expect(seen?.fixed).toEqual([edges[1], edges[3]]);
    expect(idsOf(seen?.edges)).toEqual(["free"]);
  });

  it("has edges with a placed end and their default route as connected ones", () => {
    rerouteEdges(input, ["a"], options);
    const expected: RoutedEdge = {
      id: "placed",
      source: "a",
      target: "b",
      placed: { source: TOP },
      points: [
        [0, -30],
        [250, -5],
      ],
    };
    expect(seen?.connected).toEqual([expected]);
  });
});

describe("the route of an edge with a placed end", () => {
  it("is the default one if the algorithm returns none", () => {
    expect(rerouteEdges(input, ["a"], options)["placed"]).toEqual(
      rerouteEdges(input, ["a"], { algorithm: "center-to-center" })["placed"],
    );
  });

  it("is the one the algorithm returns, rounded", () => {
    extra = {
      placed: [
        [0, -30],
        [250, 10.0001],
      ],
    };
    expect(rerouteEdges(input, ["a"], options)["placed"]).toEqual([
      [0, -30],
      [250, 10],
    ]);
  });

  it("doesn't let an algorithm change fixed edges or add others", () => {
    extra = { kept: [[7, 7]], other: [[7, 7]] };
    const routes = rerouteEdges(input, ["a"], options);
    expect(Object.keys(routes)).toEqual(["free", "kept", "placed"]);
    expect(routes["kept"]).toEqual(line);
  });
});
