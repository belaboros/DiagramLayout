import { describe, expect, it } from "vitest";
import {
  layoutEdges,
  pointOfEnd,
  rerouteEdges,
  type LayoutInput,
  type LayoutOptions,
  type Point,
  type Routes,
} from "../src/index.ts";
import { randomDiagram } from "./random-diagrams.ts";
import { brokenRules } from "./rules.ts";
import { lengthOf, shapeAt } from "./support.ts";

const options: LayoutOptions = { algorithm: "center-to-center" };
const DIAGRAMS = Array.from({ length: 500 }, (_, seed) => ({
  seed,
  input: randomDiagram(seed),
}));

/** The broken rules of all diagrams, each with the seed to find it again. */
const collect = (check: (input: LayoutInput) => string[]) =>
  DIAGRAMS.flatMap(({ seed, input }) =>
    check(input).map((problem) => `seed ${String(seed)}, ${problem}`),
  );

describe("500 random diagrams", () => {
  it("keep every general rule", () => {
    const problems = collect((input) =>
      brokenRules(input, layoutEdges(input, options)),
    );
    expect(problems).toEqual([]);
  });

  it("give the same result twice and stay unchanged", () => {
    for (const { input } of DIAGRAMS) {
      const before = structuredClone(input);
      const routes = layoutEdges(input, options);
      expect(layoutEdges(input, options)).toEqual(routes);
      expect(input).toEqual(before);
    }
  });

  it("keep their placed ends when they are re-routed", () => {
    expect(collect(misplacedEnds)).toEqual([]);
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

function misplacedEnds(input: LayoutInput): string[] {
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
    ["not evenly", { e: shifted(-6), f: shifted(10).toReversed() }],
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
