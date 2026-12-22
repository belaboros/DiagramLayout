import { describe, expect, it } from "vitest";
import {
  layoutEdges,
  pointOfEnd,
  rerouteEdges,
  type LayoutEdge,
  type LayoutInput,
  type LayoutShape,
  type PlacedEnd,
  type Point,
} from "../src/index.ts";
import { crossedEdges } from "./crossed-edges.ts";
import { countCrossed } from "./crossed-shapes.ts";
import { loadDiagrams } from "./layouts/store.ts";
import {
  brokenOrthogonalRules,
  closeStretches,
  isRightAngled,
} from "./orthogonal-rules.ts";
import { randomDiagram, spacedDiagram } from "./random-diagrams.ts";
import { lengthOf, OUTLINES, shapeAt } from "./support.ts";

const options = { algorithm: "orthogonal" };
const DIAGRAMS = Array.from({ length: 500 }, (_, seed) => seed);
/** In ms. Recording the coverage makes the code several times slower. */
const LONG = 60_000;

const collect = (
  make: (seed: number) => LayoutInput,
  check: (input: LayoutInput) => string[],
) =>
  DIAGRAMS.flatMap((seed) =>
    check(make(seed)).map((problem) => `seed ${String(seed)}, ${problem}`),
  );

const between = (
  shapes: LayoutShape[],
  source = "a",
  target = "b",
): { input: LayoutInput; route: Point[] } => {
  const input = { shapes, edges: [{ id: "e", source, target }] };
  return { input, route: layoutEdges(input, options)["e"] ?? [] };
};

describe("500 random diagrams", { timeout: LONG }, () => {
  it("have right-angled routes from outline to outline (AC-2)", () => {
    const problems = collect(randomDiagram, (input) =>
      brokenOrthogonalRules(input, layoutEdges(input, options)),
    );
    expect(problems).toEqual([]);
  });

  // Shapes that overlap in odd ways, for which a loop between unusual sides is needed; 3705 had an invisible route.
  it.each([538, 631, 697, 788, 883, 3705])(
    "and diagram %d have no route through its own shapes (AC-2)",
    (seed) => {
      const input = randomDiagram(seed);
      const routes = layoutEdges(input, options);
      expect(brokenOrthogonalRules(input, routes)).toEqual([]);
    },
  );

  it("have no crossed shape if the shapes are apart (AC-3)", () => {
    const problems = collect(spacedDiagram, (input) => {
      const routes = layoutEdges(input, options);
      const crossed = countCrossed(input, routes);
      return [
        ...brokenOrthogonalRules(input, routes),
        ...(crossed > 0 ? [`${String(crossed)} crossed shapes`] : []),
      ];
    });
    expect(problems).toEqual([]);
  });

  it("give the same result twice, and stay unchanged (AC-13)", () => {
    for (const seed of DIAGRAMS.slice(0, 100)) {
      const input = randomDiagram(seed);
      const before = structuredClone(input);
      const routes = layoutEdges(input, options);
      expect(layoutEdges(input, options)).toEqual(routes);
      expect(input).toEqual(before);
    }
  });

  it("keep placed ends when they are re-routed, with right angles (AC-9)", () => {
    const problems = collect(randomDiagram, (input) => {
      const ids = input.shapes.map(({ id }) => id);
      const routes = rerouteEdges(input, ids, options);
      // A placed end often lies inside the other shape, where no way is free.
      const edges = input.edges.filter(({ placed }) => !placed);
      return [
        ...misplacedEnds(input, routes),
        ...brokenOrthogonalRules({ ...input, edges }, routes),
      ];
    });
    expect(problems).toEqual([]);
  });
});

function misplacedEnds(
  { shapes, edges }: LayoutInput,
  routes: Record<string, Point[]>,
): string[] {
  const byId = new Map(shapes.map((shape) => [shape.id, shape]));
  return edges.flatMap(({ id, source, target, placed }) => {
    const route = routes[id] ?? [];
    const isOff = (
      end: PlacedEnd | undefined,
      shapeId: string,
      point: Point | undefined,
    ) => {
      const shape = byId.get(shapeId);
      if (!end || !shape) return false;
      const [x, y] = pointOfEnd(end, shape);
      return !point || Math.hypot(point[0] - x, point[1] - y) > 0.01;
    };
    const isBroken =
      !isRightAngled(route) ||
      isOff(placed?.source, source, route.at(0)) ||
      isOff(placed?.target, target, route.at(-1));
    return isBroken ? [`${id}: ${JSON.stringify(route)}`] : [];
  });
}

describe.each([
  ...loadDiagrams(),
  ...loadDiagrams(import.meta.dirname, "ontologies"),
])("$name", ({ input, keep }) => {
  it("has right-angled routes that are apart (AC-2, AC-6, AC-7)", () => {
    const routes = layoutEdges(input, { ...options, keep });
    const edges = input.edges.filter(({ id }) => !keep.includes(id));
    expect(brokenOrthogonalRules({ ...input, edges }, routes)).toEqual([]);
    expect(closeStretches(input.edges, routes, 2)).toEqual([]);
  });
});

describe.each(OUTLINES)("between two shapes: %s", (_, outline) => {
  const a = shapeAt("a", [0, 0], [100, 60], outline);

  it("that face each other, the route is one straight stretch (AC-5)", () => {
    expect(
      between([a, shapeAt("b", [300, 20], [100, 60], outline)]).route,
    ).toHaveLength(2);
    expect(
      between([a, shapeAt("b", [30, 200], [100, 60], outline)]).route,
    ).toHaveLength(2);
  });

  it("that lie diagonally, it has at most two bends (AC-5)", () => {
    for (const [x, y] of [
      [300, 200],
      [-300, 200],
      [300, -200],
      [-110, -70],
    ] as Point[]) {
      const { route } = between([a, shapeAt("b", [x, y], [100, 60], outline)]);
      expect(route.length).toBeLessThanOrEqual(4);
    }
  });

  it("with a third one between them, it goes around (AC-3)", () => {
    const wall = shapeAt("c", [200, 0], [80, 200], outline);
    const b = shapeAt("b", [400, 0], [100, 60], outline);
    const { input, route } = between([a, b, wall]);
    expect(countCrossed(input, { e: route })).toBe(0);
    expect(brokenOrthogonalRules(input, { e: route })).toEqual([]);
  });
});

describe("shapes in each other's way", () => {
  it("are crossed as little as possible if there is no way around", () => {
    // A closed ring around "a", and a second one only on the left.
    const shapes = [
      shapeAt("a", [0, 0], [40, 40]),
      shapeAt("b", [400, 0], [40, 40]),
      shapeAt("top", [0, -80], [220, 60]),
      shapeAt("bottom", [0, 80], [220, 60]),
      shapeAt("left", [-80, 0], [60, 220]),
      shapeAt("right", [80, 0], [60, 220]),
      shapeAt("right 2", [180, 0], [60, 220]),
    ];
    const { input, route } = between(shapes);
    expect(isRightAngled(route)).toBe(true);
    expect(countCrossed(input, { e: route })).toBe(1);
  });

  it("don't matter if they are around or inside one of the two", () => {
    const shapes = [
      shapeAt("a", [0, 0], [100, 60]),
      shapeAt("b", [400, 0], [100, 60]),
      shapeAt("frame", [0, 0], [200, 200]),
      shapeAt("part", [20, 0], [20, 20]),
    ];
    expect(between(shapes).route).toEqual([
      [50, 0],
      [350, 0],
    ]);
  });

  it("an edge to the shape around it stays inside, around other members", () => {
    const shapes = [
      shapeAt("a", [0, 0], [40, 40]),
      shapeAt("b", [100, 0], [400, 300]),
      shapeAt("c", [-60, 0], [30, 280]),
    ];
    const { input, route } = between(shapes);
    expect(countCrossed(input, { e: route })).toBe(0);
    expect(brokenOrthogonalRules(input, { e: route })).toEqual([]);
    for (const [x, y] of route) {
      expect(Math.abs(x - 100)).toBeLessThanOrEqual(200);
      expect(Math.abs(y)).toBeLessThanOrEqual(150);
    }
  });
});

describe("stretches side by side", () => {
  const parallel = (count: number): LayoutEdge[] =>
    Array.from({ length: count }, (_, i) => ({
      id: `e${String(i)}`,
      ...(i % 2 === 0
        ? { source: "a", target: "b" }
        : { source: "b", target: "a" }),
    }));

  it.each([2, 3, 5])(
    "%d edges between two shapes are apart (AC-6)",
    (count) => {
      const wall = shapeAt("wall", [250, 0], [40, 400]);
      for (const shapes of [
        [shapeAt("a", [0, 0], [100, 100]), shapeAt("b", [500, 0], [100, 100])],
        [
          shapeAt("a", [0, 0], [100, 100]),
          shapeAt("b", [500, 400], [100, 100]),
        ],
        [
          shapeAt("a", [0, 0], [100, 100]),
          shapeAt("b", [500, 0], [100, 100]),
          wall,
        ],
      ]) {
        const input = { shapes, edges: parallel(count) };
        const routes = layoutEdges(input, options);
        expect(closeStretches(input.edges, routes, 11)).toEqual([]);
        expect(crossedEdges(input.edges, routes)).toEqual([]);
        expect(brokenOrthogonalRules(input, routes)).toEqual([]);
      }
    },
  );

  /** The size of both shapes, and distances for 2, 3 and 5 edges; low shapes have less room. */
  it.each<[size: Point, apart: Point, five: number]>([
    [[100, 100], [11, 11], 11],
    [[160, 80], [11, 11], 11],
    [[120, 50], [11, 11], 6],
    [[80, 40], [11, 6], 3],
    [[80, 30], [6, 3], 1],
  ])(
    "edges bend where shapes of %j hardly face each other (AC-6)",
    ([w, h], [two, three], five) => {
      const a = shapeAt("a", [0, 0], [w, h]);
      for (const [count, apart] of [
        [2, two],
        [3, three],
        [5, five],
      ] as const)
        for (let offset = 0; offset <= h + 20; offset++) {
          const shapes = [a, shapeAt("b", [w + 220, offset], [w, h])];
          const input = { shapes, edges: parallel(count) };
          const routes = layoutEdges(input, options);
          expect(closeStretches(input.edges, routes, apart)).toEqual([]);
          expect(crossedEdges(input.edges, routes)).toEqual([]);
          expect(brokenOrthogonalRules(input, routes)).toEqual([]);
        }
    },
  );

  it("three edges to one side of a shape are apart (AC-6)", () => {
    const shapes = [
      shapeAt("hub", [0, 0], [200, 60]),
      shapeAt("a", [-200, -300], [80, 40]),
      shapeAt("b", [0, -300], [80, 40]),
      shapeAt("c", [200, -300], [80, 40]),
    ];
    const edges = ["a", "b", "c"].map((id) => ({
      id,
      source: id,
      target: "hub",
    }));
    const routes = layoutEdges({ shapes, edges }, options);
    expect(closeStretches(edges, routes, 11)).toEqual([]);
    expect(crossedEdges(edges, routes)).toEqual([]);
  });

  it("move closer together where there is less room, and evenly", () => {
    const shapes = [
      shapeAt("a", [0, 0], [100, 40]),
      shapeAt("b", [300, 0], [100, 40]),
    ];
    const routes = layoutEdges({ shapes, edges: parallel(5) }, options);
    const ys = Object.values(routes)
      .map(([start]) => start?.[1] ?? NaN)
      .toSorted((a, b) => a - b);
    const steps = ys.slice(1).map((y, i) => y - (ys[i] ?? NaN));
    expect(Math.min(...steps)).toBeGreaterThan(4);
    expect(Math.max(...steps) - Math.min(...steps)).toBeLessThan(0.1);
  });

  it("keep away from edges that stay, which don't move", () => {
    const shapes = [
      shapeAt("a", [0, 0], [100, 100]),
      shapeAt("b", [300, 0], [100, 100]),
    ];
    const points: Point[] = [
      [50, 0],
      [250, 0],
    ];
    const edges = [
      { id: "kept", source: "a", target: "b", points },
      { id: "e", source: "a", target: "b" },
    ];
    const routes = layoutEdges(
      { shapes, edges },
      { ...options, keep: ["kept"] },
    );
    expect(routes["kept"]).toEqual(points);
    expect(closeStretches(edges, routes, 11.9)).toEqual([]);
  });

  it("use the distance of the option", () => {
    const shapes = [
      shapeAt("a", [0, 0], [100, 100]),
      shapeAt("b", [300, 0], [100, 100]),
    ];
    const edges = parallel(3);
    const routes = layoutEdges(
      { shapes, edges },
      { ...options, parallelGap: 20 },
    );
    expect(closeStretches(edges, routes, 19.9)).toEqual([]);
  });
});

describe("loops (AC-7)", () => {
  const loopsOf = (shape: LayoutShape, count: number) => {
    const edges = Array.from({ length: count }, (_, i) => ({
      id: `e${String(i)}`,
      source: "a",
      target: "a",
    }));
    const input = { shapes: [shape], edges };
    return { input, routes: layoutEdges(input, options) };
  };

  it.each(OUTLINES)("are apart and visible at a %s", (_, outline) => {
    const { input, routes } = loopsOf(
      shapeAt("a", [0, 0], [100, 80], outline),
      3,
    );
    expect(brokenOrthogonalRules(input, routes)).toEqual([]);
    expect(closeStretches(input.edges, routes, 11)).toEqual([]);
    expect(crossedEdges(input.edges, routes)).toEqual([]);
  });

  /** Around "a", or in the same place, so that a loop has to cross its border. */
  const isNested = ({ w, h }: LayoutShape) => w > 100 || h > 60;

  it("are visible between shapes that overlap, touch or lie on each other", () => {
    for (const b of [
      shapeAt("b", [40, 30], [100, 60]),
      shapeAt("b", [100, 0], [100, 60]),
      shapeAt("b", [0, 0], [100, 60]),
      shapeAt("b", [0, 0], [110, 70]),
    ]) {
      const { input, route } = between([shapeAt("a", [0, 0], [100, 60]), b]);
      expect(isRightAngled(route)).toBe(true);
      expect(lengthOf(route)).toBeGreaterThanOrEqual(20);
      if (!isNested(b))
        expect(brokenOrthogonalRules(input, { e: route })).toEqual([]);
    }
  });
});

it("an end placed on a side that faces away leaves it on that side", () => {
  const shapes = [
    shapeAt("a", [0, 0], [100, 60]),
    shapeAt("b", [300, 0], [100, 60]),
  ];
  const placed = { source: { side: "left", at: 0.25 } } as const;
  const edges = [{ id: "e", source: "a", target: "b", placed }];
  const route = rerouteEdges({ shapes, edges }, ["a"], options)["e"] ?? [];
  expect(route[0]).toEqual([-50, -15]);
  expect(route[1]?.[0]).toBeLessThan(-54);
  expect(brokenOrthogonalRules({ shapes, edges }, { e: route })).toEqual([]);
});
