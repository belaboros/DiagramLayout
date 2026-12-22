import { describe, expect, it } from "vitest";
import {
  layoutEdges,
  listAlgorithms,
  registerAlgorithm,
  rerouteEdges,
  type LayoutEdge,
  type LayoutInput,
  type LayoutShape,
  type Point,
} from "../src/index.ts";
import { improving } from "../src/center-to-center-improved.ts";
import { crossedEdges } from "./crossed-edges.ts";
import { countCrossed } from "./crossed-shapes.ts";
import { brokenRules } from "./rules.ts";
import {
  distanceToLine,
  distanceToOutline,
  lengthOf,
  OUTLINES,
  shapeAt,
} from "./support.ts";

it("is listed between center-to-center and orthogonal (AC-1; spec 0008, AC-1)", () => {
  expect(listAlgorithms()).toEqual([
    { id: "center-to-center", name: "Center-to-center" },
    { id: "center-to-center-improved", name: "Center-to-center improved" },
    { id: "orthogonal", name: "Orthogonal", rightAngled: true },
  ]);
});

/** Edges given as "source target" get the ids e0, e1 and so on. */
const diagram = (shapes: LayoutShape[], ends: string[]): LayoutInput => ({
  shapes,
  edges: ends.map((pair, i): LayoutEdge => {
    const [source = "", target = ""] = pair.split(" ");
    return { id: `e${String(i)}`, source, target };
  }),
});
const improved = (input: LayoutInput) =>
  layoutEdges(input, { algorithm: "center-to-center-improved" });
const centred = (input: LayoutInput) =>
  layoutEdges(input, { algorithm: "center-to-center" });

/** Lays out without the rounds, which would correct most choices of the first search. */
function firstSearch(input: LayoutInput, keep: string[] = []) {
  const id = "first-search";
  const remove = registerAlgorithm({ ...improving(0), id });
  try {
    return layoutEdges(input, { algorithm: id, keep });
  } finally {
    remove();
  }
}

const SIZE: Point = [100, 100];

describe("a shape between two others", () => {
  it.each(OUTLINES)("is avoided: %s (AC-3)", (_, outline) => {
    for (const [at, size] of [
      [
        [200, 0],
        [60, 60],
      ],
      [
        [200, 10],
        [100, 80],
      ],
      [
        [210, -20],
        [20, 100],
      ],
    ] as [Point, Point][]) {
      const input = diagram(
        [
          shapeAt("a", [0, 0], SIZE, outline),
          shapeAt("b", [400, 30], SIZE, outline),
          shapeAt("c", at, size, outline),
        ],
        ["a b"],
      );
      expect(countCrossed(input, centred(input))).toBe(1);
      const routes = improved(input);
      expect(countCrossed(input, routes)).toBe(0);
      expect(routes["e0"]).toHaveLength(2);
      expect(brokenRules(input, routes)).toEqual([]);
    }
  });

  it("is crossed on the starting route if no line can pass it (AC-3)", () => {
    const wall = shapeAt("wall", [200, 0], [20, 2000]);
    const input = diagram(
      [shapeAt("a", [0, 0], SIZE), shapeAt("b", [400, 30], SIZE), wall],
      ["a b"],
    );
    expect(improved(input)).toEqual(centred(input));
  });

  it("is crossed if that avoids more shapes", () => {
    const input = diagram(
      [
        shapeAt("a", [0, 0], SIZE),
        shapeAt("b", [400, 0], SIZE),
        shapeAt("wall", [130, 0], [20, 2000]),
        shapeAt("c", [260, 0], [40, 40]),
      ],
      ["b a"],
    );
    expect(countCrossed(input, centred(input))).toBe(2);
    expect(countCrossed(input, improved(input))).toBe(1);
  });
});

it.each(["inner frame", "frame inner"])(
  "an edge to the frame around a shape avoids the other members: %s (AC-6)",
  (ends) => {
    const input = diagram(
      [
        shapeAt("frame", [0, 0], [600, 300]),
        shapeAt("inner", [100, 0], [60, 60]),
        shapeAt("member", [210, 0], [50, 70]),
      ],
      [ends],
    );
    expect(countCrossed(input, centred(input))).toBe(1);
    const routes = improved(input);
    expect(countCrossed(input, routes)).toBe(0);
    expect(brokenRules(input, routes)).toEqual([]);
    expect(lengthOf(routes["e0"] ?? [])).toBeGreaterThanOrEqual(10);
  },
);

it.each(["inner frame", "frame inner"])(
  "a loop to the frame around a shape stays, even if a straight line would cross less: %s (AC-11)",
  (ends) => {
    const input = diagram(
      [
        shapeAt("frame", [0, 0], [600, 300]),
        // 5 units from the right border, too close for a straight line.
        shapeAt("inner", [265, 0], [60, 60]),
        shapeAt("member", [305, -45], [40, 40]),
      ],
      [ends],
    );
    const loop = centred(input);
    expect(loop["e0"]).toHaveLength(4);
    expect(countCrossed(input, loop)).toBe(1);
    const straight: Point[] = [
      [295, 15],
      [300, -20],
    ];
    expect(countCrossed(input, { e0: straight })).toBe(0);
    expect(improved(input)).toEqual(loop);
  },
);

const a = shapeAt("a", [0, 0], SIZE);
const b = shapeAt("b", [400, 0], SIZE);

/** Two long walls between `a` and `b` with a gap. */
const gapAt = (y: number, height: number) => [
  shapeAt("upper", [200, y - height / 2 - 500], [20, 1000]),
  shapeAt("lower", [200, y + height / 2 + 500], [20, 1000]),
];

/** The smallest distance of a straight route from a shape, at points 0.5 units apart or closer. */
function distanceOf(route: Point[] = [], shape: LayoutShape): number {
  const [[x1, y1], [x2, y2]] = route as [Point, Point];
  const steps = 1000;
  const distances = Array.from({ length: steps + 1 }, (_, i) => {
    const part = i / steps;
    const point: Point = [x1 + part * (x2 - x1), y1 + part * (y2 - y1)];
    return distanceToOutline(point, shape);
  });
  return Math.min(...distances);
}

describe("the distance from other shapes (AC-7)", () => {
  it.each([-35, -20, 13, 25])("is 5 units in a wide gap at %d", (y) => {
    const walls = gapAt(y, 20);
    const input = diagram([a, b, ...walls], ["a b"]);
    const routes = improved(input);
    expect(countCrossed(input, routes)).toBe(0);
    for (const wall of walls)
      expect(distanceOf(routes["e0"], wall)).toBeGreaterThan(4.98);
  });

  it.each([-35, -20, 13, 25])("is smaller in a 4-unit gap at %d", (y) => {
    const input = diagram([a, b, ...gapAt(y, 4)], ["a b"]);
    expect(countCrossed(input, centred(input))).toBe(1);
    expect(countCrossed(input, improved(input))).toBe(0);
  });

  it.each(OUTLINES)("is 5 units from a %s", (_, outline) => {
    for (const y of [-10, 6, 12]) {
      const c = shapeAt("c", [200, y], [90, 50], outline);
      const route = improved(diagram([a, b, c], ["a b"]))["e0"];
      expect(distanceOf(route, c)).toBeGreaterThan(4.98);
    }
  });
});

describe("a shape beyond the end of a line (AC-7)", () => {
  // "e0" passes "c" on the side of "n", and n lies behind an end of the line.
  const around = (side: number) => [
    a,
    b,
    shapeAt("c", [200, side * -8], [40, 40]),
  ];

  it.each([
    ["first", -1, 44],
    ["last", 1, 356],
  ])("keeps the %s point 5 units away", (_, side, x) => {
    const n = shapeAt("n", [x, side * 42], [10, 20]);
    const without = improved(diagram(around(side), ["a b"]))["e0"];
    expect(distanceOf(without, n)).toBeLessThan(4.98);
    const route = improved(diagram([...around(side), n], ["a b"]))["e0"];
    expect(distanceOf(route, n)).toBeGreaterThan(4.98);
  });

  it.each([
    ["first", -1, 0],
    ["last", 1, 400],
  ])("doesn't matter far from the %s point", (_, side, x) => {
    // Only its box is near; the line would meet it if it went on.
    const n = shapeAt("n", [x, side * 73], [96, 80], { kind: "diamond" });
    const without = improved(diagram(around(side), ["a b"]));
    expect(distanceOf(without["e0"], n)).toBeGreaterThan(20);
    const input = diagram([...around(side), n], ["a b"]);
    expect(improved(input)).toEqual(without);
  });
});

it.each<[string, Point]>([
  ["width", [0, 30]],
  ["height", [30, 0]],
])("a shape without %s is not in the way (AC-7)", (_, size) => {
  for (const [side, y] of [
    [-1, -13],
    [1, 25],
  ] as const) {
    const shapes = [a, b, shapeAt("c", [200, side * -8], [40, 40])];
    const without = improved(diagram(shapes, ["a b"]));
    const flat = shapeAt("flat", [280, y], size);
    expect(distanceOf(without["e0"], flat)).toBeLessThan(4.98);
    expect(improved(diagram([...shapes, flat], ["a b"]))).toEqual(without);
  }
});

describe("the ends of several edges on one side (AC-8)", () => {
  const distances = (routes: Record<string, Point[]>) => {
    const ends = Object.values(routes).map((route) => route.at(-1) as Point);
    return ends.flatMap(([x, y], i) =>
      ends.slice(i + 1).map(([toX, toY]) => Math.hypot(x - toX, y - toY)),
    );
  };
  const ends = ["s0 t", "s1 t", "s2 t"];

  it("are at least 12 units apart", () => {
    const input = diagram(
      [
        ...[0, 40, 80].map((y, i) =>
          shapeAt(`s${String(i)}`, [0, y], [60, 30]),
        ),
        // The places tried on this side are 10 units apart, so neighbouring ones are too close.
        shapeAt("t", [500, 40], [100, 240]),
        shapeAt("wall", [250, -490], [20, 1100]),
      ],
      ends,
    );
    expect(countCrossed(input, centred(input))).toBe(3);
    const routes = improved(input);
    expect(countCrossed(input, routes)).toBe(0);
    for (const id of ["e0", "e1", "e2"])
      expect(routes[id]?.at(-1)?.[0]).toBe(450);
    expect(Math.min(...distances(routes))).toBeGreaterThan(11.98);
  });

  it("are closer if there is too little room", () => {
    const input = diagram(
      [
        ...[-60, -22, 12].map((y, i) =>
          shapeAt(`s${String(i)}`, [0, y], [60, 28]),
        ),
        shapeAt("t", [500, 110], [100, 20]),
        shapeAt("wall", [400, -410], [20, 1000]),
      ],
      ends,
    );
    expect(countCrossed(input, centred(input))).toBe(3);
    const routes = improved(input);
    expect(countCrossed(input, routes)).toBe(0);
    expect(Math.min(...distances(routes))).toBeLessThan(12);
  });
});

it.each([-1, 1])(
  "a moved edge that crosses none any more still looks for better ends: side %d (AC-8)",
  (side) => {
    const input = diagram(
      [
        a,
        b,
        shapeAt("c", [200, 0], [40, 40]),
        shapeAt("s", [0, side * 140], [40, 40]),
        shapeAt("upper", [300, side * 13], [20, 20]),
        shapeAt("lower", [300, side * 137], [20, 200]),
      ],
      ["a b", "s b"],
    );
    // Both edges move to avoid shapes, and then cross each other.
    expect(countCrossed(input, centred(input))).toBe(2);
    expect(crossedEdges(input.edges, firstSearch(input))).toHaveLength(1);
    // "e0" makes way, but ends 8 units from "e1", which then moves its own end.
    const routes = improved(input);
    expect(countCrossed(input, routes)).toBe(0);
    expect(crossedEdges(input.edges, routes)).toEqual([]);
    const [[x, y], [toX, toY]] = ["e0", "e1"].map((id) =>
      routes[id]?.at(-1),
    ) as [Point, Point];
    expect(Math.hypot(x - toX, y - toY)).toBeGreaterThan(11.98);
  },
);

it.each([-35, 35])(
  "ends stay 4 units apart even if the line then comes closer to a shape: gap at %d (FR-5a)",
  (y) => {
    const walls = [
      shapeAt("upper", [320, y - 507], [20, 1000]),
      shapeAt("lower", [320, y + 507], [20, 1000]),
    ];
    const other = shapeAt("other", [700, 0], SIZE);
    const alone = diagram([a, b, other, ...walls], ["a b"]);
    const clearance = (route?: Point[]) =>
      Math.min(...walls.map((wall) => distanceOf(route, wall)));
    const before = improved(alone)["e0"];
    const taken = before?.at(-1) as Point;
    expect(clearance(before)).toBeGreaterThan(4.98);
    const points: Point[] = [[650, 0], taken];
    const kept = { id: "kept", source: "other", target: "b", points };
    const input = { ...alone, edges: [...alone.edges, kept] };
    const route = layoutEdges(input, {
      algorithm: "center-to-center-improved",
      keep: ["kept"],
    })["e0"];
    const [x, endY] = route?.at(-1) as Point;
    expect(Math.hypot(x - taken[0], endY - taken[1])).toBeGreaterThan(3.98);
    expect(clearance(route)).toBeLessThan(4.98);
    expect(countCrossed(alone, { e0: route ?? [] })).toBe(0);
  },
);

describe("5 units from shapes rank above 12 units between ends (FR-5b, c)", () => {
  const other = shapeAt("other", [700, 0], SIZE);
  const algorithm = "center-to-center-improved";

  /** Lays out "a b" beside another edge that ends on "b" where "a b" would end without it. */
  function besideTakenEnd(input: LayoutInput, layOut: typeof improved) {
    const taken = layOut(input)["e0"]?.at(-1) as Point;
    const points: Point[] = [[650, 0], taken];
    const kept = { id: "kept", source: "other", target: "b", points };
    const route = layOut({ ...input, edges: [...input.edges, kept] })["e0"];
    const [x, y] = route?.at(-1) as Point;
    return { route, apart: Math.hypot(x - taken[0], y - taken[1]) };
  }

  // The next place on "b" is 7.7 units away; from the one after it, the line comes within 1 unit of a wall.
  function expectClearOf(
    walls: LayoutShape[],
    { route, apart }: ReturnType<typeof besideTakenEnd>,
  ) {
    for (const wall of walls)
      expect(distanceOf(route, wall)).toBeGreaterThan(4.98);
    expect(apart).toBeGreaterThan(3.98);
    expect(apart).toBeLessThan(11.98);
  }

  it.each([-25, 25])("when shapes are avoided first: gap at %d", (y) => {
    const walls = [
      shapeAt("upper", [320, y - 510], [20, 1000]),
      shapeAt("lower", [320, y + 510], [20, 1000]),
    ];
    const input = diagram([a, b, other, ...walls], ["a b"]);
    expect(countCrossed(input, centred(input))).toBe(1);
    const layOut = (one: LayoutInput) => firstSearch(one, keptIn(one));
    expectClearOf(walls, besideTakenEnd(input, layOut));
  });

  it.each([-1, 1])("when edges are avoided in the rounds: side %d", (side) => {
    // The starting route passes "near" and crosses only the edge to it.
    const near = shapeAt("near", [320, side * 10], [20, 10]);
    const wall = shapeAt("wall", [320, side * 535], [20, 1000]);
    const far = shapeAt("far", [320, side * -600], [20, 20]);
    const points: Point[] = [
      [320, side * -590],
      [320, side * 5],
    ];
    const crossing = { id: "crossing", source: "far", target: "near", points };
    const { shapes, edges } = diagram([a, b, other, near, wall, far], ["a b"]);
    const input = { shapes, edges: [...edges, crossing] };
    const layOut = (one: LayoutInput) =>
      layoutEdges(one, { algorithm, keep: keptIn(one) });
    const start = { ...centred(input), crossing: points };
    expect(countCrossed(input, start)).toBe(0);
    expect(crossedEdges(input.edges, start)).toHaveLength(1);
    const beside = besideTakenEnd(input, layOut);
    expectClearOf([near, wall], beside);
    const after = { e0: beside.route ?? [], crossing: points };
    expect(crossedEdges(input.edges, after)).toEqual([]);
  });

  const keptIn = ({ edges }: LayoutInput) =>
    edges.filter(({ points }) => points).map(({ id }) => id);
});

describe("two ways around a shape (AC-9)", () => {
  const heightAt200 = (input: LayoutInput, layOut = improved) => {
    const [[x1, y1], [x2, y2]] = layOut(input)["e0"] as [Point, Point];
    return y1 + ((200 - x1) / (x2 - x1)) * (y2 - y1);
  };
  const c = shapeAt("c", [200, 0], [40, 40]);

  it.each([
    ["below", -1],
    ["above", 1],
  ])("leads %s if an edge is on the other side", (_, side) => {
    const d = shapeAt("d", [200, side * 150], [40, 40]);
    const input = diagram([a, b, c, d], ["a b", "d c"]);
    expect(Math.sign(heightAt200(input))).toBe(-side);
    // Already when shapes are avoided first, not only in the rounds.
    expect(Math.sign(heightAt200(input, firstSearch))).toBe(-side);
  });

  it("leads along the side that is nearer to the starting route", () => {
    for (const side of [-1, 1]) {
      const beside = shapeAt("c", [200, side * 8], [40, 40]);
      // High enough that both ways are open from every place on "a".
      const tall = shapeAt("b", [400, 0], [100, 300]);
      const y = heightAt200(diagram([a, tall, beside], ["a b"]));
      expect(Math.sign(y)).toBe(-side);
    }
  });
});

describe("two edges that cross (AC-19)", () => {
  const top = shapeAt("top", [0, 0], SIZE);
  const bottom = shapeAt("bottom", [0, 120], SIZE);

  it("are moved apart if that is possible", () => {
    // "v" lies between "top" and the middle of "t", so the first edge can pass above it.
    const input = diagram(
      [
        top,
        bottom,
        shapeAt("t", [400, 100], [100, 600]),
        shapeAt("v", [250, 40], [20, 20]),
      ],
      ["top t", "bottom v"],
    );
    expect(countCrossed(input, centred(input))).toBe(0);
    expect(crossedEdges(input.edges, centred(input))).toHaveLength(1);
    const routes = improved(input);
    expect(countCrossed(input, routes)).toBe(0);
    expect(crossedEdges(input.edges, routes)).toEqual([]);
    expect(brokenRules(input, routes)).toEqual([]);
  });

  it("stay where they are if they cross wherever their ends are", () => {
    const input = diagram(
      [
        shapeAt("west", [-300, 0], [40, 40]),
        shapeAt("east", [300, 0], [40, 40]),
        shapeAt("north", [0, -300], [40, 40]),
        shapeAt("south", [0, 300], [40, 40]),
      ],
      ["west east", "north south"],
    );
    expect(crossedEdges(input.edges, centred(input))).toHaveLength(1);
    expect(improved(input)).toEqual(centred(input));
  });
});

it("an edge returns to its start before others make way for it without need (FR-2)", () => {
  // A random diagram, reduced. "e1" moves only if another edge is still away from its start in the next round.
  const input: LayoutInput = {
    shapes: [
      shapeAt("s0", [140, 360], [160, 120], { kind: "pill" }),
      shapeAt("s1", [110, 180], [20, 120]),
      shapeAt("s2", [110, 330], [140, 140], { kind: "ellipse" }),
      shapeAt("s3", [230, 220], [20, 40]),
    ],
    edges: [
      { id: "e1", source: "s3", target: "s1" },
      { id: "e2", source: "s1", target: "s0" },
      { id: "e4", source: "s0", target: "s1" },
      { id: "e9", source: "s3", target: "s0" },
    ],
  };
  const routes = improved(input);
  expect(routes["e1"]).toEqual(centred(input)["e1"]);
  expect(routes["e9"]).not.toEqual(centred(input)["e9"]);
  expect(crossedEdges(input.edges, routes)).toEqual([]);
});

it.each([2, 3, 5])("%d parallel edges avoid a shape together (AC-10)", (n) => {
  const shapes = [
    shapeAt("a", [0, 0], [100, 160]),
    shapeAt("b", [400, 30], [100, 160]),
    shapeAt("c", [200, 10], [40, 40]),
  ];
  const ends = ["a b", "b a", "b a", "a b", "a b"].slice(0, n);
  const input = diagram(shapes, ends);
  expect(countCrossed(input, centred(input))).toBeGreaterThan(0);
  const routes = improved(input);
  expect(countCrossed(input, routes)).toBe(0);
  expect(brokenRules(input, routes)).toEqual([]);
  const [first = [], second = []] = [routes["e0"], routes["e1"]];
  const [from, to] = second as [Point, Point];
  expect(distanceToLine(first[0] ?? [0, 0], from, to)).toBeCloseTo(12, 0);
});

// The order of the ids decides which of the two shapes comes first in the search.
it.each([
  ["frame", "inner"],
  ["outer", "inner"],
])(
  "parallel edges to the frame around a shape keep their order: %s, %s (AC-10)",
  (frame, inner) => {
    const input = diagram(
      [
        shapeAt(frame, [0, 0], [600, 300]),
        shapeAt(inner, [100, 0], [60, 60]),
        shapeAt("member", [210, 0], [50, 70]),
      ],
      [`${inner} ${frame}`, `${inner} ${frame}`],
    );
    /** On which side of "e0" the other edge starts, seen from the inner shape. */
    const sideOfOther = (routes: Record<string, Point[]>) => {
      const [[x, y], [toX, toY]] = routes["e0"] as [Point, Point];
      const [otherX, otherY] = routes["e1"]?.[0] ?? [NaN, NaN];
      return Math.sign((toX - x) * (otherY - y) - (toY - y) * (otherX - x));
    };
    const before = centred(input);
    const routes = improved(input);
    expect(countCrossed(input, before)).toBe(2);
    expect(countCrossed(input, routes)).toBe(0);
    expect(sideOfOther(routes)).toBe(sideOfOther(before));
  },
);

it("parallel edges lie closer where a shape is small (AC-10)", () => {
  const shapes = [
    shapeAt("a", [0, 0], [6, 20]),
    shapeAt("b", [400, 0], [100, 200]),
    shapeAt("c", [200, 10], [40, 40]),
  ];
  const input = diagram(shapes, ["a b", "b a", "a b"]);
  expect(countCrossed(input, centred(input))).toBeGreaterThan(0);
  const routes = improved(input);
  expect(countCrossed(input, routes)).toBe(0);
  expect(brokenRules(input, routes)).toEqual([]);
  const [from, to] = routes["e1"] as [Point, Point];
  const apart = distanceToLine(routes["e0"]?.[0] ?? [NaN, NaN], from, to);
  expect(apart).toBeGreaterThan(3.9);
  expect(apart).toBeLessThan(11.9);
});

describe("parallel edges from a flat or tiny shape (AC-10)", () => {
  const apart = (routes: Record<string, Point[]>) => {
    const [from, to] = routes["e1"] as [Point, Point];
    return distanceToLine(routes["e0"]?.[0] ?? [NaN, NaN], from, to);
  };

  it("take a way further off where they fit at the wanted distance", () => {
    const shapes = [
      shapeAt("a", [0, 0], [60, 10]),
      shapeAt("b", [400, 60], [100, 200]),
      shapeAt("c", [150, 40], [60, 60]),
    ];
    const input = diagram(shapes, ["a b", "a b"]);
    expect(countCrossed(input, centred(input))).toBeGreaterThan(0);
    const routes = improved(input);
    expect(countCrossed(input, routes)).toBe(0);
    // On the nearest way around c they would be about 9 units apart.
    expect(apart(routes)).toBeCloseTo(12, 1);
  });

  it("rather cross a shape than lie closer together than 4 units", () => {
    const shapes = [
      shapeAt("a", [0, 0], [60, 6]),
      shapeAt("b", [400, 0], [100, 100]),
      shapeAt("c", [200, 0], [40, 40]),
    ];
    const input = diagram(shapes, ["a b", "a b"]);
    expect(countCrossed(input, centred(input))).toBe(2);
    const routes = improved(input);
    // Only lines 3.7 units apart would both pass c.
    expect(countCrossed(input, routes)).toBe(1);
    expect(apart(routes)).toBeGreaterThan(3.98);
  });

  it("avoid a shape less than 4 units apart if they already started closer", () => {
    const shapes = [
      shapeAt("a", [0, 0], [3, 3]),
      shapeAt("b", [400, 0], [100, 200]),
      shapeAt("c", [200, 0], [40, 40]),
    ];
    const input = diagram(shapes, ["a b", "a b"]);
    const before = centred(input);
    expect(apart(before)).toBeLessThan(3);
    expect(countCrossed(input, before)).toBe(2);
    const routes = improved(input);
    expect(countCrossed(input, routes)).toBe(0);
    expect(apart(routes)).toBeGreaterThan(apart(before) - 0.1);
  });
});

describe("a fixed edge (AC-14)", () => {
  const c = shapeAt("c", [200, 10], [40, 40]);
  const other = shapeAt("other", [700, 0], SIZE);
  // The places tried on its left side are 8 units apart, so the next one is too close.
  const tall = shapeAt("b", [400, 0], [100, 160]);
  const alone = diagram([a, tall, c, other], ["a b"]);
  const NOWHERE: Point = [NaN, NaN];
  const algorithm = "center-to-center-improved";

  it.each([
    [
      "kept when all are laid out",
      (input: LayoutInput) => layoutEdges(input, { algorithm, keep: ["kept"] }),
    ],
    [
      "of another shape when some are re-routed",
      (input: LayoutInput) => rerouteEdges(input, ["a"], { algorithm }),
    ],
  ])("keeps a moved end 12 units away: %s", (_, layOut) => {
    const taken = improved(alone)["e0"]?.at(-1) ?? NOWHERE;
    const points: Point[] = [[650, 0], taken];
    const kept = { id: "kept", source: "other", target: "b", points };
    const input = { ...alone, edges: [...alone.edges, kept] };
    const routes = layOut(input);
    const end = routes["e0"]?.at(-1) ?? NOWHERE;
    expect(Math.hypot(end[0] - taken[0], end[1] - taken[1])).toBeGreaterThan(
      11.98,
    );
    expect(countCrossed(alone, routes)).toBe(0);
  });
});
