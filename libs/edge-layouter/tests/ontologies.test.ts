// All levels of both ACME ontologies (spec 0002, FR-11).
import { describe, expect, it } from "vitest";
import { layoutEdges, type Point } from "../src/index.ts";
import { crossedEdges } from "./crossed-edges.ts";
import { countCrossed, crossedShapes } from "./crossed-shapes.ts";
import { loadDiagrams } from "./layouts/store.ts";
import { OUTLINES, shapeAt } from "./support.ts";

/** One level is a test diagram with pictures. */
const PICTURED = "ontology-acme-b-l4";
const ontologies = [
  ...loadDiagrams(import.meta.dirname, "ontologies"),
  ...loadDiagrams().filter(({ name }) => name === PICTURED),
];

/** The sums of the spec's table: with center-to-center, and at most with center-to-center improved. */
const CROSSED: Record<string, [centred: number, improved: number]> = {
  "acme-b-l1": [3, 0],
  "acme-b-l2": [8, 0],
  "acme-b-l3": [11, 0],
  "acme-l1": [0, 0],
  "acme-l2": [0, 0],
  "acme-l3": [3, 1],
  "acme-l4": [15, 7],
  [PICTURED]: [18, 0],
};

it("are all there", () => {
  expect(ontologies.map(({ name }) => name)).toEqual(Object.keys(CROSSED));
});

describe.each(ontologies)("$name", ({ name, input, keep }) => {
  const [centred, improved] = CROSSED[name] ?? [NaN, NaN];

  it("crosses as many shapes center-to-center as the spec says", () => {
    const routes = layoutEdges(input, { algorithm: "center-to-center", keep });
    expect(countCrossed(input, routes, keep)).toBe(centred);
  });

  it("crosses at most as many shapes as the spec allows when improved (AC-5)", () => {
    const algorithm = "center-to-center-improved";
    const routes = layoutEdges(input, { algorithm, keep });
    expect(countCrossed(input, routes, keep)).toBeLessThanOrEqual(improved);
  });
});

/** Crossings between edges: with center-to-center, and at most with center-to-center improved. */
const EDGE_CROSSINGS: Record<string, [centred: number, improved: number]> = {
  "acme-b-l1": [0, 0],
  "acme-b-l2": [2, 0],
  "acme-b-l3": [7, 3],
  "acme-l1": [0, 0],
  "acme-l2": [1, 0],
  "acme-l3": [61, 48],
  "acme-l4": [77, 68],
  [PICTURED]: [20, 17],
};

describe.each(ontologies)("the edges of $name", ({ name, input, keep }) => {
  it("cross each other at most as often as the spec allows (AC-5)", () => {
    const [centred, improved] = EDGE_CROSSINGS[name] ?? [NaN, NaN];
    const crossings = (algorithm: string) =>
      crossedEdges(input.edges, layoutEdges(input, { algorithm, keep })).length;
    expect(crossings("center-to-center")).toBe(centred);
    expect(crossings("center-to-center-improved")).toBeLessThanOrEqual(
      improved,
    );
  });
});

/** Crossings between edges outside frames, at most (spec 0008, AC-4). No shape may be crossed. */
const ORTHOGONAL_CROSSINGS: Record<string, number> = {
  "acme-b-l1": 0,
  "acme-b-l2": 0,
  "acme-b-l3": 6,
  "acme-l1": 0,
  "acme-l2": 0,
  "acme-l3": 51,
  "acme-l4": 68,
  [PICTURED]: 19,
};

it.each(ontologies)(
  "orthogonal edges of $name cross no shape, and few other edges (spec 0008, AC-4)",
  ({ name, input, keep }) => {
    const routes = layoutEdges(input, { algorithm: "orthogonal", keep });
    expect(countCrossed(input, routes, keep)).toBe(0);
    const edges = input.edges.filter(({ id }) => !keep.includes(id));
    const most = ORTHOGONAL_CROSSINGS[name] ?? NaN;
    expect(crossedEdges(edges, routes).length).toBeLessThanOrEqual(most);
  },
);

const NOWHERE: Point = [NaN, NaN];

it("the edges to LAB cross neither a shape nor each other (AC-18)", () => {
  const { input, keep } = ontologies.find(({ name }) => name === PICTURED) ?? {
    input: { shapes: [], edges: [] },
    keep: [],
  };
  const sources = [
    "CollectiveLabBudget",
    "EngineerLabBudget",
    "PlatformResource",
  ];
  const edges = input.edges.filter(
    ({ source, target }) => target === "LAB" && sources.includes(source),
  );
  expect(edges).toHaveLength(3);
  const algorithm = "center-to-center-improved";
  const routes = layoutEdges(input, { algorithm, keep });
  expect(countCrossed({ ...input, edges }, routes)).toBe(0);
  expect(crossedEdges(edges, routes)).toEqual([]);
  const ends = edges.map(({ id }) => (routes[id] ?? []).at(-1) ?? NOWHERE);
  for (const [i, [x, y]] of ends.entries())
    for (const [toX, toY] of ends.slice(i + 1))
      expect(Math.hypot(x - toX, y - toY)).toBeGreaterThan(3.98);
});

describe("the counter of crossed shapes", () => {
  const a = shapeAt("a", [0, 0], [40, 40]);
  const b = shapeAt("b", [400, 0], [40, 40]);
  const ab = { id: "ab", source: "a", target: "b" };
  const straight: [number, number][] = [
    [20, 0],
    [380, 0],
  ];

  it.each(OUTLINES)("tells crossing a %s from touching it", (_, outline) => {
    const crossed = (y: number) => {
      const between = shapeAt("c", [200, y], [80, 60], outline);
      return crossedShapes([a, b, between], ab, straight);
    };
    expect(crossed(0)).toEqual(["c"]);
    expect(crossed(-29.5)).toEqual(["c"]);
    expect(crossed(30)).toEqual([]);
    expect(crossed(-31)).toEqual([]);
  });

  it("counts a frame and the shapes in it, but nothing without a size", () => {
    const frame = shapeAt("frame", [200, 0], [200, 100]);
    const inFrame = shapeAt("in", [200, 0], [50, 50]);
    const flat = shapeAt("flat", [300, 0], [0, 100]);
    const shapes = [a, b, frame, inFrame, flat];
    expect(crossedShapes(shapes, ab, straight)).toEqual(["frame", "in"]);
  });

  it("leaves out shapes around and inside the edge's own shapes", () => {
    const around = shapeAt("around", [0, 0], [300, 300]);
    const inside = shapeAt("inside", [15, 0], [10, 10]);
    const deep: [number, number][] = [
      [0, 0],
      [400, 0],
    ];
    expect(crossedShapes([a, b, around, inside], ab, deep)).toEqual([]);
  });

  it("counts the other members for an edge to the frame around its shape", () => {
    const frame = shapeAt("b", [100, 0], [600, 300]);
    const member = shapeAt("member", [200, 0], [50, 50]);
    expect(crossedShapes([a, frame, member], ab, straight)).toEqual(["member"]);
  });
});
