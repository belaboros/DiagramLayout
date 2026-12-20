import { describe, expect, it } from "vitest";
import {
  layoutEdges,
  pointOfEnd,
  registerAlgorithm,
  rerouteEdges,
  type LayoutInput,
  type LayoutOptions,
  type Point,
  type Routes,
} from "../src/index.ts";
import { improving } from "../src/center-to-center-improved.ts";
import { crossedEdges } from "./crossed-edges.ts";
import { crossedShapes } from "./crossed-shapes.ts";
import { brokenImprovements, needlessMoves } from "./improvement.ts";
import { loadDiagrams } from "./layouts/store.ts";
import { randomDiagram } from "./random-diagrams.ts";
import { brokenCentreRules, brokenRules } from "./rules.ts";
import { lengthOf, shapeAt } from "./support.ts";

const options: LayoutOptions = { algorithm: "center-to-center" };
const improved: LayoutOptions = { algorithm: "center-to-center-improved" };
/** The improved algorithm without its rounds: ends move only to avoid shapes. */
const onlyShapes: LayoutOptions = { algorithm: "only-shapes" };
registerAlgorithm({ ...improving(0), id: "only-shapes" });
const DIAGRAMS = Array.from({ length: 500 }, (_, seed) => ({
  seed,
  input: randomDiagram(seed),
}));

/** The broken rules of all diagrams, each with the seed to find it again. */
const collect = (check: (input: LayoutInput) => string[]) =>
  DIAGRAMS.flatMap(({ seed, input }) =>
    check(input).map((problem) => `seed ${String(seed)}, ${problem}`),
  );

/** In ms. Recording the coverage makes the code several times slower; speed.test.ts checks the speed. */
const LONG = 60_000;

describe("500 random diagrams", { timeout: LONG }, () => {
  it("keep every general rule", () => {
    const problems = collect((input) => {
      const routes = layoutEdges(input, options);
      return [
        ...brokenRules(input, routes),
        ...brokenCentreRules(input, routes),
      ];
    });
    expect(problems).toEqual([]);
  });

  it("keep the rules with center-to-center improved, and never cross more shapes (AC-4)", () => {
    expect(collect((input) => checkImproved(input))).toEqual([]);
  });

  it("keep their routes if nothing is crossed, and edges cross no more often than if only shapes were avoided (AC-2, AC-4)", () => {
    let untouched = 0;
    const problems = collect((input) => {
      const before = layoutEdges(input, options);
      const after = layoutEdges(input, improved);
      const isClear =
        crossedEdges(input.edges, before).length === 0 &&
        input.edges.every(
          (edge) =>
            crossedShapes(input.shapes, edge, before[edge.id] ?? [], 0.001)
              .length === 0,
        );
      if (isClear) untouched += 1;
      return [
        ...(isClear && JSON.stringify(before) !== JSON.stringify(after)
          ? ["moved without need"]
          : []),
        ...addedCrossings(input),
      ];
    });
    expect(problems).toEqual([]);
    expect(untouched).toBeGreaterThan(20);
  });

  it.each([options, improved])(
    "give the same result twice and stay unchanged: $algorithm",
    (options) => {
      for (const { input } of DIAGRAMS) {
        const before = structuredClone(input);
        const routes = layoutEdges(input, options);
        expect(layoutEdges(input, options)).toEqual(routes);
        expect(input).toEqual(before);
      }
    },
  );

  it("keep their placed ends when they are re-routed", () => {
    expect(collect((input) => misplacedEnds(input, options))).toEqual([]);
  });

  it("keep them with center-to-center improved, which only moves free ends", () => {
    const problems = collect((input) => [
      ...misplacedEnds(input, improved),
      ...checkRerouted(input),
    ]);
    expect(problems).toEqual([]);
  });

  it("contain every kind of route", () => {
    const routes = DIAGRAMS.flatMap(({ input }) =>
      Object.values(layoutEdges(input, options)),
    );
    const loops = routes.filter(({ length }) => length === 4).length;
    expect(loops).toBeGreaterThan(500);
    expect(routes.length - loops).toBeGreaterThan(500);
  });
});

/** Whether edges cross each other more often than if ends moved only to avoid shapes (AC-4). */
function addedCrossings(input: LayoutInput, keep: string[] = []): string[] {
  const [after, most] = [improved, onlyShapes].map(
    (options) =>
      crossedEdges(input.edges, layoutEdges(input, { ...options, keep }))
        .length,
  ) as [number, number];
  return after > most
    ? [`${String(after)} instead of ${String(most)} crossings between edges`]
    : [];
}

/** The problems of center-to-center improved. */
function checkImproved(input: LayoutInput, keep: string[] = []): string[] {
  const before = layoutEdges(input, { ...options, keep });
  const after = layoutEdges(input, { ...improved, keep });
  const edges = input.edges.filter(({ id }) => !keep.includes(id));
  return [
    ...brokenRules({ ...input, edges }, after),
    ...brokenImprovements({ ...input, edges }, before, after),
    ...needlessMoves(input, before, after),
  ];
}

it.each([1069, 1137, 2507, 2546])(
  "random diagram %d moves no edge that could as well stay (FR-2)",
  (seed) => {
    expect(checkImproved(randomDiagram(seed))).toEqual([]);
  },
);

describe.each([
  ...loadDiagrams(),
  ...loadDiagrams(import.meta.dirname, "ontologies"),
])("$name", ({ name, input, keep }) => {
  it("keeps the rules with center-to-center improved", () => {
    expect(checkImproved(input, keep)).toEqual([]);
    expect(addedCrossings(input, keep)).toEqual([]);
    const routes = layoutEdges(input, { ...improved, keep });
    if (!["self-loops", "overlapping"].includes(name)) return;
    const starting = Object.entries(layoutEdges(input, { ...options, keep }));
    const loops = starting.filter(([, { length }]) => length > 2);
    expect(loops.length).toBeGreaterThan(0);
    expect(routes).toMatchObject(Object.fromEntries(loops));
  });
});

/** The problems of edges with a placed end that center-to-center improved has moved. */
function checkRerouted(input: LayoutInput): string[] {
  const ids = input.shapes.map(({ id }) => id);
  const before = rerouteEdges(input, ids, options);
  const after = rerouteEdges(input, ids, improved);
  const connected = input.edges.filter(({ placed }) => placed);
  return connected.flatMap((edge) => {
    if (JSON.stringify(before[edge.id]) === JSON.stringify(after[edge.id]))
      return [];
    // Each is a group of its own.
    const alone = { ...input, edges: [edge] };
    return [
      ...brokenRules(alone, after),
      ...brokenImprovements(alone, before, after),
    ];
  });
}

function misplacedEnds(input: LayoutInput, options: LayoutOptions): string[] {
  const ids = input.shapes.map(({ id }) => id);
  const routes = rerouteEdges(input, ids, options);
  const shapes = new Map(input.shapes.map((shape) => [shape.id, shape]));
  return input.edges.flatMap(({ id, source, target, placed }) => {
    const route = routes[id] ?? [];
    const ends = [
      [route.at(0), placed?.source, shapes.get(source)],
      [route.at(-1), placed?.target, shapes.get(target)],
    ] as const;
    const isOff = ends.some(
      ([point, end, shape]) =>
        end && shape && !isSame(point, pointOfEnd(end, shape)),
    );
    const isValid = route.flat().every(Number.isFinite) && lengthOf(route) > 0;
    return isOff || !isValid ? [`${id}: ${JSON.stringify(route)}`] : [];
  });
}

const isSame = ([x, y]: Point = [NaN, NaN], [toX, toY]: Point) =>
  Math.hypot(x - toX, y - toY) < 0.01;

const input: LayoutInput = {
  shapes: [
    shapeAt("a", [0, 0], [100, 100]),
    shapeAt("b", [300, 0], [100, 100]),
  ],
  edges: [
    { id: "e", source: "a", target: "b" },
    { id: "f", source: "b", target: "a" },
  ],
};
const good: Routes = layoutEdges(input, options);
const shifted = (dy: number): Point[] => [
  [50, dy],
  [250, dy],
];

describe("the rules themselves", () => {
  it.each<[problem: string, routes: Routes]>([
    ["no route", { e: good["e"] ?? [] }],
    ["no visible route", { ...good, e: [] }],
    [
      "starts off",
      {
        ...good,
        e: [
          [40, -6],
          [250, -6],
        ],
      },
    ],
    [
      "ends off",
      {
        ...good,
        e: [
          [50, -6],
          [260, -6],
        ],
      },
    ],
    [
      "loop between",
      {
        ...good,
        e: [
          [50, 0],
          [60, 0],
          [70, 0],
          [250, 0],
        ],
      },
    ],
    [
      "neither 2 nor 4",
      {
        ...good,
        e: [
          [50, 0],
          [60, 0],
          [250, 0],
        ],
      },
    ],
    [
      "through its own",
      {
        ...good,
        e: [
          [-50, -6],
          [250, -6],
        ],
      },
    ],
    ["too far apart", { e: shifted(-9), f: shifted(9).toReversed() }],
    ["same route", { e: shifted(0), f: shifted(0).toReversed() }],
    [
      "not parallel",
      {
        ...good,
        e: [
          [50, -6],
          [250, 20],
        ],
      },
    ],
  ])("find a layout with: %s", (problem, routes) => {
    expect(brokenRules(input, good)).toEqual([]);
    expect(brokenRules(input, routes).join()).toContain(problem);
  });
});

describe("the rules for parallel edges", () => {
  it("find parallel edges that are not evenly spaced", () => {
    const third = { id: "g", source: "a", target: "b" };
    const three = { ...input, edges: [...input.edges, third] };
    const routes = { e: shifted(-9), f: shifted(0), g: shifted(4) };
    const reversed = { ...routes, f: routes.f.toReversed() };
    expect(brokenRules(three, reversed).join()).toContain("not evenly spaced");
  });

  it("find edges beside the centre line", () => {
    const around = { e: shifted(-6), f: shifted(4).toReversed() };
    expect(brokenRules(input, around)).toEqual([]);
    expect(brokenCentreRules(input, good)).toEqual([]);
    expect(brokenCentreRules(input, around).join()).toContain("not evenly");
    const turned: Routes = {
      e: [
        [50, -6],
        [250, 4],
      ],
    };
    expect(brokenCentreRules(input, turned).join()).toContain("not along");
  });
});
