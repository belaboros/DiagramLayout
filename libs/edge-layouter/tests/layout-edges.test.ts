import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  layoutEdges,
  LayoutInputError,
  listAlgorithms,
  registerAlgorithm,
  type Algorithm,
  type LayoutInput,
  type LayoutOptions,
} from "../src/index.ts";
import { shapeAt } from "./support.ts";

/** Joins the top-left corners, with more decimals than a result may have. */
const corners: Algorithm = {
  id: "test-corners",
  name: "Corners",
  route: ({ shapes, edges, parallelGap }) =>
    Object.fromEntries(
      edges.map((edge) => {
        const from = shapes.get(edge.source);
        const to = shapes.get(edge.target);
        return [
          edge.id,
          [
            [(from?.x ?? 0) + 1 / 3, -0.001],
            [to?.x ?? 0, parallelGap],
          ],
        ];
      }),
    ),
};

const options: LayoutOptions = { algorithm: "test-corners" };
const a = shapeAt("a", [0, 0], [100, 40]);
const b = shapeAt("b", [300, 0], [100, 40]);
const input: LayoutInput = {
  shapes: [a, b],
  edges: [
    { id: "ab", source: "a", target: "b" },
    {
      id: "ba",
      source: "b",
      target: "a",
      points: [
        [1.23456, 2],
        [3, 4],
      ],
    },
  ],
};

let unregister: () => void;
beforeEach(() => {
  unregister = registerAlgorithm(corners);
});
afterEach(() => {
  unregister();
});

describe("layoutEdges", () => {
  it("returns a route for every edge, rounded to 0.01", () => {
    expect(layoutEdges(input, options)).toEqual({
      ab: [
        [-49.67, 0],
        [250, 12],
      ],
      ba: [
        [250.33, 0],
        [-50, 12],
      ],
    });
  });

  it("gives the same result twice and leaves the input as it was", () => {
    const before = structuredClone(input);
    const first = layoutEdges(input, options);
    expect(layoutEdges(input, options)).toEqual(first);
    expect(input).toEqual(before);
  });

  it("returns the routes of edges to keep unchanged", () => {
    const routes = layoutEdges(input, { ...options, keep: ["ba"] });
    expect(routes["ba"]).toEqual(input.edges[1]?.points);
    expect(routes["ba"]).not.toBe(input.edges[1]?.points);
    expect(routes["ab"]).toHaveLength(2);
  });

  it("passes the distance of parallel edges on", () => {
    const routes = layoutEdges(input, { ...options, parallelGap: 5 });
    expect(routes["ab"]?.[1]).toEqual([250, 5]);
  });

  it("handles ids that are names of object properties", () => {
    const edges = [{ id: "__proto__", source: "a", target: "b" }];
    const routes = layoutEdges({ shapes: [a, b], edges }, options);
    expect(Object.entries(routes)).toHaveLength(1);
  });

  it("reports an algorithm that leaves an edge out", () => {
    const remove = registerAlgorithm({
      id: "test-none",
      name: "None",
      route: () => ({}),
    });
    expect(() => layoutEdges(input, { algorithm: "test-none" })).toThrow(
      /test-none.*"ab"/,
    );
    remove();
  });
});

describe("the registry", () => {
  it("lists algorithms by id and name until they are removed", () => {
    const entry = { id: "test-corners", name: "Corners" };
    expect(listAlgorithms()).toContainEqual(entry);
    unregister();
    expect(listAlgorithms()).not.toContainEqual(entry);
  });

  it("refuses a second algorithm with the same id", () => {
    expect(() => registerAlgorithm(corners)).toThrow(/test-corners/);
  });
});

describe("invalid input", () => {
  const edge = { id: "e", source: "a", target: "b" };
  const cases: [
    problem: string,
    element: string,
    input: LayoutInput,
    options?: Partial<LayoutOptions>,
  ][] = [
    ["unknown algorithm", "nope", input, { algorithm: "nope" }],
    [
      "missing source",
      "e",
      { shapes: [a, b], edges: [{ ...edge, source: "x" }] },
    ],
    [
      "missing target",
      "e",
      { shapes: [a, b], edges: [{ ...edge, target: "x" }] },
    ],
    ["x not a number", "b", { shapes: [a, { ...b, x: NaN }], edges: [edge] }],
    ["infinite y", "b", { shapes: [a, { ...b, y: Infinity }], edges: [] }],
    ["infinite width", "b", { shapes: [a, { ...b, w: Infinity }], edges: [] }],
    ["negative height", "b", { shapes: [a, { ...b, h: -1 }], edges: [] }],
    [
      "radius not a number",
      "b",
      {
        shapes: [a, { ...b, outline: { kind: "rect", radius: NaN } }],
        edges: [],
      },
    ],
    ["the same shape twice", "a", { shapes: [a, b, a], edges: [edge] }],
    ["the same edge twice", "e", { shapes: [a, b], edges: [edge, edge] }],
    [
      "a bend point that is not a number",
      "e",
      { shapes: [a, b], edges: [{ ...edge, points: [[0, NaN]] }] },
    ],
    [
      "an edge to keep without points",
      "e",
      { shapes: [a, b], edges: [edge] },
      { keep: ["e"] },
    ],
    ["an unknown edge to keep", "x", input, { keep: ["x"] }],
    ["a negative gap", "parallelGap", input, { parallelGap: -1 }],
  ];

  it.each(cases)("names the element: %s", (_, element, bad, extra) => {
    let error: unknown;
    try {
      layoutEdges(bad, { ...options, ...extra });
    } catch (caught) {
      error = caught;
    }
    expect(error).toBeInstanceOf(LayoutInputError);
    expect(error).toMatchObject({ elementId: element });
    expect((error as Error).message).toContain(`"${element}"`);
  });
});
