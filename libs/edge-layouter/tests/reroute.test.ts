import { describe, expect, it } from "vitest";
import {
  attachEnds,
  layoutEdges,
  LayoutInputError,
  pointOfEnd,
  rerouteEdges,
  type LayoutEdge,
  type LayoutOptions,
  type LayoutShape,
  type PlacedEnd,
  type Point,
} from "../src/index.ts";
import { crossedEdges } from "./crossed-edges.ts";
import { countCrossed } from "./crossed-shapes.ts";
import {
  centreOf,
  distanceToLine,
  distanceToOutline,
  lengthOf,
  OUTLINES,
  shapeAt,
} from "./support.ts";

const options: LayoutOptions = { algorithm: "center-to-center" };
const QUARTER: PlacedEnd = { side: "top", at: 0.25 };
const NOWHERE: Point = [NaN, NaN];

const first = (route: Point[] = []) => route.at(0) ?? NOWHERE;
const last = (route: Point[] = []) => route.at(-1) ?? NOWHERE;

function expectNear(point: Point, expected: Point) {
  expect(point[0]).toBeCloseTo(expected[0], 1);
  expect(point[1]).toBeCloseTo(expected[1], 1);
}

const a = shapeAt("a", [0, 0], [100, 60]);
const b = shapeAt("b", [300, 100], [80, 40]);
const c = shapeAt("c", [0, 300], [80, 40]);

describe("rerouteEdges", () => {
  it.each(OUTLINES)("keeps an end placed on a %s", (_, outline) => {
    const edge: LayoutEdge = {
      id: "e",
      source: "a",
      target: "b",
      placed: { source: QUARTER },
    };
    for (const [from, to] of [
      [a, b],
      [{ ...a, x: 40, y: -90 }, b],
      [a, { ...b, x: -200, y: -300 }],
    ] as [LayoutShape, LayoutShape][]) {
      const source = { ...from, outline };
      const target = { ...to, outline };
      const input = { shapes: [source, target], edges: [edge] };
      const route = rerouteEdges(input, ["b"], options)["e"] ?? [];
      expect(route).toHaveLength(2);
      expectNear(first(route), pointOfEnd(QUARTER, source));
      expect(distanceToOutline(last(route), target)).toBeLessThan(0.05);
      const off = distanceToLine(centreOf(target), first(route), last(route));
      expect(off).toBeLessThan(0.2);
    }
  });

  it("keeps placed targets, and both ends", () => {
    const edges: LayoutEdge[] = [
      { id: "t", source: "a", target: "b", placed: { target: QUARTER } },
      {
        id: "both",
        source: "a",
        target: "b",
        placed: { source: { side: "bottom", at: 0.5 }, target: QUARTER },
      },
    ];
    const routes = rerouteEdges({ shapes: [a, b], edges }, ["a"], options);
    expect(last(routes["t"])).toEqual([280, 80]);
    expect(routes["both"]).toEqual([
      [0, 30],
      [280, 80],
    ]);
  });
});

describe("the edges that rerouteEdges returns", () => {
  it("are only those of the given shapes, laid out by the algorithm", () => {
    const edges: LayoutEdge[] = [
      { id: "ab", source: "a", target: "b", points: [[1, 2]], placed: {} },
      { id: "ba", source: "b", target: "a" },
      { id: "ac", source: "a", target: "c" },
    ];
    const input = { shapes: [a, b, c], edges };
    const before = structuredClone(input);
    const { ab, ba } = layoutEdges(input, options);
    expect(rerouteEdges(input, ["b"], options)).toEqual({ ab, ba });
    expect(rerouteEdges(input, [], options)).toEqual({});
    expect(input).toEqual(before);
  });

  it("makes no room for an edge with a placed end, and leaves kept edges", () => {
    const points: Point[] = [
      [1.2345, 0],
      [9, 9],
    ];
    const edges: LayoutEdge[] = [
      { id: "free", source: "a", target: "b" },
      { id: "kept", source: "a", target: "b", points },
      { id: "placed", source: "a", target: "b", placed: { source: QUARTER } },
    ];
    const input = { shapes: [a, b], edges };
    const routes = rerouteEdges(input, ["a"], { ...options, keep: ["kept"] });
    const alone = { shapes: [a, b], edges: edges.slice(0, 1) };
    expect(routes["free"]).toEqual(layoutEdges(alone, options)["free"]);
    expect(routes["kept"]).toEqual(points);
  });

  it.each([
    ["a missing shape", "x", ["x"], {}],
    [
      "a place outside the side",
      "e",
      ["a"],
      { source: { side: "top", at: 2 } },
    ],
    ["no place", "e", ["a"], { target: { side: "top", at: NaN } }],
  ] as const)("names the element: %s", (_, element, ids, placed) => {
    const edges = [{ id: "e", source: "a", target: "b", placed }];
    const reroute = () => rerouteEdges({ shapes: [a, b], edges }, ids, options);
    expect(reroute).toThrow(LayoutInputError);
    expect(reroute).toThrow(`"${element}"`);
  });
});

describe("a placed end on shapes that are not apart", () => {
  const route = (shapes: LayoutShape[], placed: LayoutEdge["placed"]) => {
    const target = shapes[1]?.id ?? "a";
    const edges = [{ id: "e", source: "a", target, ...(placed && { placed }) }];
    return rerouteEdges({ shapes, edges }, ["a"], options)["e"] ?? [];
  };

  it("stays straight if they overlap", () => {
    const over = shapeAt("b", [60, 30], [100, 60]);
    const line = route([a, over], { source: QUARTER });
    expect(line).toHaveLength(2);
    expect(first(line)).toEqual([-25, -30]);
    expect(distanceToOutline(last(line), over)).toBeLessThan(0.05);
  });

  it("stays straight between a shape and one around it", () => {
    const frame = shapeAt("b", [0, 0], [400, 300]);
    const line = route([a, frame], { source: { side: "right", at: 0.5 } });
    expect(line).toEqual([
      [50, 0],
      [200, 0],
    ]);
  });

  it("becomes a loop if the line is too short", () => {
    // The placed end lies 5 units inside the other shape's border.
    const over = shapeAt("b", [0, -5], [100, 60]);
    const place: PlacedEnd = { side: "top", at: 0.5 };
    const loop = route([a, over], { source: place });
    expect(loop.length).toBeGreaterThan(2);
    expect(lengthOf(loop)).toBeGreaterThanOrEqual(10);
    expect(first(loop)).toEqual([0, -30]);
    expect(distanceToOutline(last(loop), over)).toBeLessThan(0.05);
  });

  it("works if the placed end is the centre of the other shape", () => {
    const over = shapeAt("b", [0, -30], [60, 60]);
    const line = route([a, over], { source: { side: "top", at: 0.5 } });
    expect(line).toEqual([
      [0, -30],
      [0, -60],
    ]);
  });

  it.each(["top", "right", "bottom", "left"] as const)(
    "is a loop on the %s of a shape with itself",
    (side) => {
      for (const placed of [
        { source: { side, at: 0.25 } },
        { target: { side, at: 0.6 } },
      ]) {
        const loop = route([a], placed);
        expect(loop).toHaveLength(4);
        expect(lengthOf(loop)).toBeGreaterThan(40);
        for (const end of [first(loop), last(loop)])
          expect(distanceToOutline(end, a)).toBeLessThan(0.05);
      }
    },
  );

  it("goes around the shape the shorter way between two placed ends", () => {
    const source: PlacedEnd = { side: "left", at: 0.5 };
    const right: PlacedEnd = { side: "right", at: 0.25 };
    const top: PlacedEnd = { side: "top", at: 0.5 };
    expect(route([a], { source, target: right })).toEqual([
      [-50, 0],
      [-70, 0],
      [-70, -50],
      [70, -50],
      [70, -15],
      [50, -15],
    ]);
    const there = route([a], { source, target: top });
    const back = route([a], { source: top, target: source });
    expect(there).toHaveLength(5);
    expect(back).toEqual(there.toReversed());
  });
});

const improved: LayoutOptions = { algorithm: "center-to-center-improved" };
const left = shapeAt("a", [0, 0], [100, 100]);
const right = shapeAt("b", [400, 0], [100, 100]);
const between = shapeAt("c", [200, 0], [40, 40]);
const place: PlacedEnd = { side: "right", at: 0.25 };
const other: PlacedEnd = { side: "left", at: 0.5 };
const oneEdge = (placed: LayoutEdge["placed"], source = "a") => ({
  id: "e",
  source,
  target: source === "a" ? "b" : "a",
  ...(placed && { placed }),
});
const bothWays = (shapes: LayoutShape[], edges: LayoutEdge[]) => {
  const input = { shapes, edges };
  return {
    input,
    before: rerouteEdges(input, ["a"], options),
    after: rerouteEdges(input, ["a"], improved),
  };
};

describe("a placed end with center-to-center improved (AC-13)", () => {
  it.each(OUTLINES)("stays, and the free end avoids a %s", (_, outline) => {
    const shapes = [left, right, between].map((one) => ({ ...one, outline }));
    const [from] = shapes as [LayoutShape];
    const to = shapes[1] ?? from;
    for (const [edge, isSource] of [
      [oneEdge({ source: place }), true],
      [oneEdge({ target: place }, "b"), false],
    ] as const) {
      const { input, before, after } = bothWays(shapes, [edge]);
      expect(countCrossed(input, before)).toBe(1);
      expect(countCrossed(input, after)).toBe(0);
      const route = after["e"] ?? [];
      expect(route).toHaveLength(2);
      const [placed, free] = isSource ? route : route.toReversed();
      expectNear(placed ?? NOWHERE, pointOfEnd(place, from));
      expect(distanceToOutline(free ?? NOWHERE, to)).toBeLessThan(0.05);
    }
  });

  it.each([
    ["no shape is in the way", [left, right], { source: place }],
    [
      "no straight line can pass",
      [left, right, shapeAt("c", [200, 0], [20, 2000])],
      { source: place },
    ],
    [
      "both ends are placed",
      [left, right, between],
      { source: { side: "right", at: 0.5 }, target: other },
    ],
    [
      // A shorter line, to the near side of "b", would not cross the shape.
      "both ends are placed, one on the far side",
      [left, right, shapeAt("c", [450, 0], [40, 40])],
      {
        source: { side: "right", at: 0.5 },
        target: { side: "right", at: 0.5 },
      },
    ],
  ] as [string, LayoutShape[], LayoutEdge["placed"]][])(
    "keeps the route of center-to-center if %s",
    (_, shapes, placed) => {
      const { before, after } = bothWays(shapes, [oneEdge(placed)]);
      expect(after).toEqual(before);
    },
  );

  it("keeps the loop of a shape with itself", () => {
    const edge = { id: "e", source: "a", target: "a" };
    const over = shapeAt("c", [60, -40], [40, 40]);
    const edges = [{ ...edge, placed: { source: place } }];
    const { before, after } = bothWays([left, over], edges);
    expect(after).toEqual(before);
  });
});

describe("the free end with center-to-center improved (AC-13)", () => {
  it.each([
    ["the inner shape", { source: { side: "right", at: 0.5 } }],
    ["the frame around it", { target: { side: "right", at: 0.5 } }],
  ] as [string, LayoutEdge["placed"]][])(
    "avoids another member of a frame if it is on %s",
    (_, placed) => {
      const shapes = [
        left,
        shapeAt("b", [0, 0], [700, 300]),
        shapeAt("c", [200, 0], [40, 40]),
      ];
      const { input, before, after } = bothWays(shapes, [oneEdge(placed)]);
      expect(countCrossed(input, before)).toBe(1);
      expect(countCrossed(input, after)).toBe(0);
      expect(lengthOf(after["e"] ?? [])).toBeGreaterThanOrEqual(10);
    },
  );

  it("avoids another edge, also if no shape is in the way", () => {
    const shapes = [
      left,
      right,
      shapeAt("c", [200, -200], [40, 40]),
      shapeAt("d", [200, 0], [4, 4]),
    ];
    // From above down to a small shape on the centre line, which the edge passes above.
    const points: Point[] = [
      [200, -180],
      [200, 30],
    ];
    const crossing = { id: "x", source: "c", target: "d", points };
    const below: PlacedEnd = { side: "right", at: 0.95 };
    const edges = [oneEdge({ source: below }), crossing];
    const { input, before, after } = bothWays(shapes, edges);
    const crossings = (routes: Record<string, Point[]>) =>
      crossedEdges(input.edges, { ...routes, x: points }).length;
    expect(crossings(before)).toBe(1);
    expect(crossings(after)).toBe(0);
    expectNear(first(after["e"]), [50, 45]);
  });

  it("keeps the free end away from the ends of other edges", () => {
    const shapes = [left, right, between, shapeAt("d", [700, 0], [100, 100])];
    const edge = oneEdge({ source: place });
    const alone = last(bothWays(shapes, [edge]).after["e"]);
    const points: Point[] = [[650, 0], alone];
    const taken = { id: "x", source: "d", target: "b", points };
    const { input, after } = bothWays(shapes, [edge, taken]);
    const [x, y] = last(after["e"]);
    expect(Math.hypot(x - alone[0], y - alone[1])).toBeGreaterThan(11.98);
    expect(countCrossed(input, after)).toBe(0);
    expect(Object.keys(after)).toEqual(["e"]);
  });
});

describe("a line from a placed end to the frame around its shape (AC-6, AC-13)", () => {
  it.each([
    ["from the inner shape", "a", "b"],
    ["from the frame", "b", "a"],
  ])(
    "is at least 10 units long %s, even if a shorter one would cross less",
    (_, source, target) => {
      // The frame's border is 5 units below the inner shape, and "c" blocks the way to the right.
      const inner = shapeAt("a", [0, 0], [100, 60]);
      const frame = shapeAt("b", [-80, -20], [310, 110]);
      const member = shapeAt("c", [70, 10], [40, 60]);
      const end: PlacedEnd = { side: "bottom", at: 0.9 };
      const placed = source === "a" ? { source: end } : { target: end };
      const edge = { id: "e", source, target, placed };
      const { input, before, after } = bothWays([inner, frame, member], [edge]);
      expect(countCrossed(input, before)).toBe(1);
      expect(
        countCrossed(input, {
          e: [
            [40, 30],
            [40, 35],
          ],
        }),
      ).toBe(0);
      expect(after["e"]).toHaveLength(2);
      expect(lengthOf(after["e"] ?? [])).toBeGreaterThanOrEqual(10);
    },
  );
});

describe("attachEnds", () => {
  const points: Point[] = [
    [0, 0],
    [0.12345, 200],
    [300, 200],
    [0, 0],
  ];
  const attach = (edge: Partial<LayoutEdge>, shapes = [a, b]) =>
    attachEnds(
      { shapes, edges: [{ id: "e", source: "a", target: "b", ...edge }] },
      "e",
    );

  it("keeps bend points and aims both ends at the nearest one", () => {
    expect(attach({ points })).toEqual([
      [0.02, 30],
      [0.12345, 200],
      [300, 200],
      [300, 120],
    ]);
  });

  it("keeps placed ends", () => {
    const route = attach({ points, placed: { source: QUARTER } });
    expect(first(route)).toEqual([-25, -30]);
    expect(route).toHaveLength(4);
    expect(last(route)).toEqual([300, 120]);
  });

  it("works with a bend point in the centre of a shape", () => {
    const route = attach({
      points: [
        [9, 9],
        [0, 0],
        [9, 9],
      ],
    });
    expect(distanceToOutline(first(route), a)).toBeLessThan(0.05);
  });

  it("routes an edge without bend points like a single edge", () => {
    const edges = [{ id: "e", source: "a", target: "b" }];
    const expected = layoutEdges({ shapes: [a, b], edges }, options)["e"];
    expect(attach({ points: points.slice(0, 2) })).toEqual(expected);
    expect(attach({})).toEqual(expected);
    const placed = { target: QUARTER };
    expect(last(attach({ placed }))).toEqual([280, 80]);
    expect(attach({ target: "a" }, [a])).toHaveLength(4);
  });

  it("names a missing edge", () => {
    expect(() => attachEnds({ shapes: [a], edges: [] }, "nope")).toThrow(
      LayoutInputError,
    );
  });
});
