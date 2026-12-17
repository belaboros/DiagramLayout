import { describe, expect, it } from "vitest";
import {
  layoutEdges,
  listAlgorithms,
  type LayoutEdge,
  type LayoutOptions,
  type LayoutShape,
  type Point,
} from "../src/index.ts";
import {
  centreOf,
  distanceToLine,
  distanceToOutline,
  lengthOf,
  OUTLINES,
  shapeAt,
} from "./support.ts";

const options: LayoutOptions = { algorithm: "center-to-center" };
const PAIRS = OUTLINES.flatMap(([from, source]) =>
  OUTLINES.map(([to, target]) => ({ from, to, source, target })),
);

/** Lays out edges given as "source target" and returns their routes in that order. */
function routesOf(
  shapes: LayoutShape[],
  ends: string[],
  extra: Partial<LayoutOptions> = {},
): Point[][] {
  const edges = ends.map((pair, i): LayoutEdge => {
    const [source = "", target = ""] = pair.split(" ");
    return { id: `e${String(i)}`, source, target };
  });
  const routes = layoutEdges({ shapes, edges }, { ...options, ...extra });
  return edges.map(({ id }) => routes[id] ?? []);
}

function expectOnOutlines(
  route: Point[],
  source: LayoutShape,
  target: LayoutShape,
) {
  expect(distanceToOutline(route.at(0) ?? [NaN, NaN], source)).toBeLessThan(
    0.05,
  );
  expect(distanceToOutline(route.at(-1) ?? [NaN, NaN], target)).toBeLessThan(
    0.05,
  );
}

/** Signed distances of straight routes from the line through two centres. */
function offsetsOf(routes: Point[][], a: LayoutShape, b: LayoutShape) {
  const [[ax, ay], [bx, by]] = [centreOf(a), centreOf(b)];
  const length = Math.hypot(bx - ax, by - ay);
  return routes.map((route) =>
    route.map(
      ([x, y]) => ((x - ax) * (by - ay) - (y - ay) * (bx - ax)) / length,
    ),
  );
}

it("is listed for users", () => {
  expect(listAlgorithms()).toContainEqual({
    id: "center-to-center",
    name: "Center-to-center",
  });
});

describe("a single edge", () => {
  it.each(PAIRS)(
    "runs from outline to outline on the centre line: $from to $to",
    ({ source, target }) => {
      const a = shapeAt("a", [0, 0], [120, 50], source);
      for (const centre of [
        [300, 0],
        [0, -250],
        [260, 170],
        [-140, 90],
      ] as Point[]) {
        const b = shapeAt("b", centre, [60, 80], target);
        const [route = []] = routesOf([a, b], ["a b"]);
        expect(route).toHaveLength(2);
        expectOnOutlines(route, a, b);
        const [start = [0, 0], end = [0, 0]] = route;
        expect(distanceToLine([0, 0], start, end)).toBeLessThan(0.1);
        expect(distanceToLine(centre, start, end)).toBeLessThan(0.1);
        // Between the shapes, not through them.
        const gap = Math.hypot(end[0] - start[0], end[1] - start[1]);
        expect(gap).toBeLessThan(Math.hypot(...centre));
        expect(Math.hypot(...start)).toBeLessThan(Math.hypot(...end));
      }
    },
  );

  it("loses its bend points and ignores shapes in the way and placed ends", () => {
    const shapes = [
      shapeAt("a", [0, 0], [100, 40]),
      shapeAt("between", [200, 0], [100, 100]),
      shapeAt("b", [400, 0], [100, 40]),
    ];
    const edge: LayoutEdge = {
      id: "e",
      source: "a",
      target: "b",
      points: [
        [0, 20],
        [0, 90],
        [400, 20],
      ],
      placed: { source: { side: "bottom", at: 0.5 } },
    };
    expect(layoutEdges({ shapes, edges: [edge] }, options)).toEqual({
      e: [
        [50, 0],
        [350, 0],
      ],
    });
  });
});

const MIXED = ["a b", "b a", "a b", "a b", "b a"];

describe("parallel edges", () => {
  it.each([2, 3, 5])(
    "%i of them run side by side, 12 units apart and symmetrical",
    (count) => {
      const a = shapeAt("a", [0, 0], [200, 160]);
      const b = shapeAt("b", [500, 130], [200, 160]);
      const ends = MIXED.slice(0, count);
      const routes = routesOf([a, b], ends);
      const offsets = offsetsOf(routes, a, b);
      const expected = ends.map((_, i) => (i - (count - 1) / 2) * 12);
      const sign = Math.sign((offsets[0]?.[0] ?? 0) * (expected[0] ?? 0));
      offsets.forEach((ofRoute, i) => {
        for (const offset of ofRoute)
          expect(offset * sign).toBeCloseTo(expected[i] ?? NaN, 1);
      });
      routes.forEach((route, i) => {
        const back = ends[i] === "b a";
        expectOnOutlines(route, back ? b : a, back ? a : b);
      });
    },
  );

  it("take the distance from the caller", () => {
    const a = shapeAt("a", [0, 0], [100, 100]);
    const b = shapeAt("b", [300, 0], [100, 100]);
    const routes = routesOf([a, b], ["a b", "a b"], { parallelGap: 30 });
    const heights = routes.map(([start]) => start?.[1] ?? NaN);
    expect(heights.toSorted((x, y) => x - y)).toEqual([-15, 15]);
  });

  it.each(PAIRS)(
    "move closer where the shapes are small: $from to $to",
    ({ source, target }) => {
      const a = shapeAt("a", [0, 0], [30, 16], source);
      const b = shapeAt("b", [130, 60], [120, 80], target);
      const routes = routesOf([a, b], MIXED);
      routes.forEach((route, i) => {
        const back = MIXED[i] === "b a";
        expectOnOutlines(route, back ? b : a, back ? a : b);
      });
      const offsets = offsetsOf(routes, a, b).map(([offset = NaN]) => offset);
      const steps = offsets
        .slice(1)
        .map((offset, i) => Math.abs(offset - (offsets[i] ?? NaN)));
      for (const step of steps) {
        expect(step).toBeGreaterThan(1);
        expect(step).toBeLessThan(12);
        expect(step).toBeCloseTo(steps[0] ?? NaN, 1);
      }
    },
  );
});

describe("the spreading of parallel edges", () => {
  it("keeps the order whatever the order of the input", () => {
    const shapes = [
      shapeAt("a", [0, 0], [100, 100]),
      shapeAt("b", [300, 40], [100, 100]),
    ];
    const edges = ["e2", "e0", "e1"].map((id) => ({
      id,
      source: "a",
      target: "b",
    }));
    const routes = layoutEdges({ shapes, edges }, options);
    const turned = layoutEdges(
      { shapes: shapes.toReversed(), edges: edges.toReversed() },
      options,
    );
    expect(turned).toEqual(routes);
  });

  it("makes no room for an edge that is kept", () => {
    const shapes = [
      shapeAt("a", [0, 0], [100, 100]),
      shapeAt("b", [300, 0], [100, 100]),
    ];
    const points: Point[] = [
      [50, 30],
      [250, 30],
    ];
    const edges = [
      { id: "kept", source: "a", target: "b", points },
      { id: "e", source: "a", target: "b" },
    ];
    const routes = layoutEdges(
      { shapes, edges },
      { ...options, keep: ["kept"] },
    );
    expect(routes["e"]?.[0]).toEqual([50, 0]);
  });
});

/** At least 10 units long, from outline to outline, and no two routes the same. */
function expectVisible(
  routes: Point[][],
  source: LayoutShape,
  target: LayoutShape,
) {
  for (const route of routes) {
    expect(lengthOf(route)).toBeGreaterThanOrEqual(10);
    expectOnOutlines(route, source, target);
  }
  expect(new Set(routes.map((r) => JSON.stringify(r))).size).toBe(
    routes.length,
  );
}

const THREE = ["a b", "a b", "a b"];

describe("an edge from a shape to itself", () => {
  it.each(OUTLINES)("is a loop to the right of a %s", (_, outline) => {
    const a = shapeAt("a", [0, 0], [100, 60], outline);
    const routes = routesOf([a], ["a a", "a a", "a a"], { parallelGap: 15 });
    expectVisible(routes, a, a);
    const furthest = routes.map((route) => {
      expect(route).toHaveLength(4);
      expect(route[1]?.[0]).toBe(route[2]?.[0]);
      return route[1]?.[0] ?? NaN;
    });
    expect(furthest[0]).toBeGreaterThan(50);
    expect((furthest[1] ?? NaN) - (furthest[0] ?? NaN)).toBeCloseTo(15, 6);
    expect((furthest[2] ?? NaN) - (furthest[1] ?? NaN)).toBeCloseTo(15, 6);
  });
});

describe("an edge between a shape and one around it", () => {
  it.each(OUTLINES)("runs outwards from a %s to the border", (_, outline) => {
    const a = shapeAt("a", [60, -30], [80, 40], outline);
    const frame = shapeAt("b", [0, 0], [500, 400]);
    const [out = [], back = []] = routesOf([a, frame], ["a b", "b a"]);
    const [single = []] = routesOf([a, frame], ["a b"]);
    expectVisible([out, single], a, frame);
    expectVisible([back], frame, a);
    expect(single).toHaveLength(2);
    const [start = [0, 0], end = [0, 0]] = single;
    expect(distanceToLine([60, -30], start, end)).toBeLessThan(0.1);
    expect(distanceToLine([0, 0], start, end)).toBeLessThan(0.1);
    expect(Math.hypot(...end)).toBeGreaterThan(Math.hypot(...start));
  });

  it("runs upwards if both have the same centre", () => {
    const a = shapeAt("a", [0, 0], [40, 40]);
    const frame = shapeAt("b", [0, 0], [200, 200]);
    expect(routesOf([a, frame], ["b a"])).toEqual([
      [
        [0, -100],
        [0, -20],
      ],
    ]);
  });

  it("doesn't depend on the ids of the shapes", () => {
    const inner = shapeAt("z", [60, 0], [40, 40]);
    const frame = shapeAt("b", [0, 0], [300, 200]);
    const [out, back] = [["z b"], ["b z"]].map((ends) =>
      routesOf([inner, frame], ends),
    );
    expect(out).toEqual([
      [
        [80, 0],
        [150, 0],
      ],
    ]);
    expect(back).toEqual(out?.map((route) => route.toReversed()));
  });

  it("is a loop if there is too little space", () => {
    const a = shapeAt("a", [0, -50], [40, 90]);
    const frame = shapeAt("b", [0, 0], [200, 200]);
    const routes = routesOf([a, frame], THREE);
    expectVisible(routes, a, frame);
    for (const route of routes) expect(route).toHaveLength(4);
  });
});

describe("an edge between overlapping shapes", () => {
  const a = shapeAt("a", [0, 0], [100, 60]);

  it.each(PAIRS)(
    "is a loop to the right of both: $from and $to",
    ({ source, target }) => {
      const from = { ...a, outline: source };
      const to = shapeAt("b", [40, -25], [90, 70], target);
      const routes = routesOf([from, to], THREE);
      expectVisible(routes, from, to);
      for (const route of routes) {
        expect(route).toHaveLength(4);
        expect(route[1]?.[0]).toBeGreaterThan(85);
      }
      const [there = []] = routesOf([from, to], ["a b"]);
      const [back = []] = routesOf([from, to], ["b a"]);
      expect(back).toEqual(there.toReversed());
    },
  );

  it.each([
    ["touch", shapeAt("b", [100, 0], [100, 60])],
    ["are equal", shapeAt("b", [0, 0], [100, 60])],
    [
      "cross each other away from the line between their centres",
      shapeAt("b", [58, 120], [20, 200]),
    ],
  ])("is a loop if they %s", (_, b) => {
    const routes = routesOf([a, b], THREE);
    expectVisible(routes, a, b);
    for (const route of routes) expect(route).toHaveLength(4);
  });

  it("is straight if only the boxes overlap, not the outlines", () => {
    const circle = { kind: "ellipse" } as const;
    const left = shapeAt("a", [0, 0], [100, 100], circle);
    const right = shapeAt("b", [85, 85], [100, 100], circle);
    expect(routesOf([left, right], ["a b"])[0]).toHaveLength(2);
  });

  it("is straight again once they are apart", () => {
    const b = shapeAt("b", [101, 0], [100, 60]);
    expect(routesOf([a, b], ["a b"])).toEqual([
      [
        [50, 0],
        [51, 0],
      ],
    ]);
  });
});

describe("shapes without width and height", () => {
  const dot = shapeAt("a", [10, 10], [0, 0]);

  it("are laid out as points", () => {
    const b = shapeAt("b", [110, 10], [20, 20]);
    expect(routesOf([dot, b], ["a b"])).toEqual([
      [
        [10, 10],
        [100, 10],
      ],
    ]);
  });

  it("get loops at the same point", () => {
    const b = shapeAt("b", [10, 10], [0, 0]);
    expectVisible(routesOf([dot, b], THREE), dot, b);
    expectVisible(routesOf([dot], ["a a"]), dot, dot);
  });

  it("reach the border of a shape around them", () => {
    const b = shapeAt("b", [0, 0], [100, 100]);
    expect(routesOf([dot, b], ["a b"])).toEqual([
      [
        [10, 10],
        [50, 50],
      ],
    ]);
  });
});

describe("shapes on the border between two kinds of routes", () => {
  type Box = [x: number, y: number, w: number, h: number];
  const boxed = (id: string, [x, y, w, h]: Box, by = 0): LayoutShape => ({
    ...shapeAt(id, [0, 0], [0, 0]),
    ...{ x: x + by, y: y + by, w, h },
  });

  // Sums such as 0.1 + 0.2 are not exact, and the error depends on where the shapes are.
  it.each<[string, Box, Box]>([
    [
      "touching the border from the inside",
      [9.1, 15.6, 71.3, 20.7],
      [0.1, 0.1, 80.3, 90.1],
    ],
    [
      "10 units from the border",
      [20.3, 10.1, 40.1, 20.7],
      [0.2, 0.1, 80.3, 90.1],
    ],
    [
      "overlapping at the same height",
      [60.2, 2.4, 70.1, 55.7],
      [0.1, 0.1, 80.3, 60.3],
    ],
  ])("keep their route wherever they are: %s", (_, a, b) => {
    const [route = []] = routesOf([boxed("a", a), boxed("b", b)], ["a b"]);
    for (let by = -300; by <= 300; by++) {
      const shapes = [boxed("a", a, by), boxed("b", b, by)];
      const [moved = []] = routesOf(shapes, ["a b"]);
      expect(moved).toHaveLength(route.length);
      for (const [i, [x, y]] of moved.entries()) {
        expect(Math.abs(x - by - (route[i]?.[0] ?? NaN))).toBeLessThan(0.015);
        expect(Math.abs(y - by - (route[i]?.[1] ?? NaN))).toBeLessThan(0.015);
      }
    }
  });
});
