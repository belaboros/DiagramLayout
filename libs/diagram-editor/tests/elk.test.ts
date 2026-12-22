// The layout of ELK without frames (spec 0007, AC-2, AC-3, AC-5, AC-12).
import type { Outline } from "@diagram-layout/edge-layouter";
import { expect, test } from "vitest";
import { labelPosition } from "../src/edits/labels.ts";
import type { Diagram } from "../src/index.ts";
import {
  isRightAngled,
  layOut,
  offOutline,
  overlapping,
} from "./node-layout-support.ts";
import { boxOf, edge, edgeOf, shape, type Box } from "./support.ts";

const NO_ROUTE = [
  [0, 0],
  [1, 1],
] as const satisfies [number, number][];

const link = (id: string, source: string, target: string, text?: string) =>
  edge(id, source, target, [...NO_ROUTE], {
    ...(text === undefined
      ? {}
      : {
          label: {
            dx: 3,
            dy: 4,
            lines: [
              { text, color: "#000000", font: { family: "Inter", size: 12 } },
            ],
          },
        }),
  });

const CHAIN: Diagram = {
  shapes: ["a", "b", "c"].map((id) => shape(id, [100, 50, 80, 40])),
  edges: [link("ab", "a", "b"), link("bc", "b", "c")],
};

test("a chain of overlapping shapes becomes layers with room between them", async () => {
  const laidOut = await layOut(CHAIN);
  const boxes = ["a", "b", "c"].map((id) => boxOf(laidOut, id));
  expect(overlapping(boxes)).toEqual([]);
  const [a, b, c] = boxes as [Box, Box, Box];
  expect(b[1] - a[1] - a[3]).toBeGreaterThanOrEqual(46);
  expect(c[1] - b[1] - b[3]).toBeGreaterThanOrEqual(46);
  expect(a.slice(0, 2)).toEqual([100, 50]);
  expect(CHAIN.shapes[1]).toMatchObject({ x: 100, y: 50 });
});

test.each([
  ["down", 1, 1],
  ["up", 1, -1],
  ["right", 0, 1],
  ["left", 0, -1],
] as const)("the layers run %s", async (direction, axis, sign) => {
  const laidOut = await layOut(CHAIN, { direction });
  const [a, b] = [boxOf(laidOut, "a"), boxOf(laidOut, "b")];
  expect(Math.sign(b[axis] - a[axis])).toBe(sign);
  expect(b[1 - axis]).toBe(a[1 - axis]);
});

const OUTLINES: Outline[] = [
  { kind: "ellipse" },
  { kind: "diamond" },
  { kind: "pill" },
  { kind: "rect", radius: 15 },
  { kind: "rect", radius: 0 },
];

/** Every shape is linked to several others, with a loop, a cycle and parallel edges. */
const MIXED: Diagram = {
  shapes: [
    ...OUTLINES.map((outline, i) => ({
      ...shape(`s${String(i)}`, [i * 7, i * 5, 90 + i * 10, 40]),
      outline,
    })),
    shape("alone", [0, 0, 50, 50]),
  ],
  edges: [
    ...OUTLINES.flatMap((_, i) =>
      OUTLINES.slice(i + 1).map((__, j) =>
        link(
          `e${String(i)}${String(j)}`,
          `s${String(i)}`,
          `s${String(i + j + 1)}`,
        ),
      ),
    ),
    link("cycle", "s4", "s0"),
    link("again", "s0", "s1"),
    link("loop", "s1", "s1"),
  ],
};

test.each(["down", "right", "up", "left"] as const)(
  "%s: all routes have right angles and end on the outlines",
  async (direction) => {
    const laidOut = await layOut(MIXED, { direction });
    const shapes = new Map(laidOut.shapes.map((one) => [one.id, one]));
    expect(
      overlapping(laidOut.shapes.map(({ id }) => boxOf(laidOut, id))),
    ).toEqual([]);
    for (const one of laidOut.edges) {
      expect(isRightAngled(one), one.id).toBe(true);
      const ends = [
        [one.points[0], one.source],
        [one.points.at(-1), one.target],
      ] as const;
      for (const [point, id] of ends) {
        const at = shapes.get(id);
        expect(point && at && offOutline(point, at), one.id).toBeLessThan(0.05);
      }
    }
  },
);

test("the option for bends sets the radius, and ends placed by hand become automatic", async () => {
  const placed = { source: { side: "left", at: 0.2 } } as const;
  const [first, ...others] = CHAIN.edges;
  const diagram = {
    ...CHAIN,
    edges: first ? [{ ...first, placed }, ...others] : [],
  };
  const rounded = edgeOf(await layOut(diagram), "ab");
  expect(rounded.look.bendRadius).toBe(8);
  expect(rounded.placed).toBeUndefined();
  const sharp = edgeOf(await layOut(diagram, { edges: "sharp" }), "ab");
  expect(sharp.look.bendRadius).toBeUndefined();
});

test("labels overlap neither shapes nor each other", async () => {
  const diagram: Diagram = {
    shapes: ["a", "b", "c", "d"].map((id) => shape(id, [0, 0, 60, 30])),
    edges: [
      link("1", "a", "c", "has a long label"),
      link("2", "a", "d", "is part of"),
      link("3", "b", "c", "belongs to"),
      link("4", "b", "d", "another long label"),
      link("5", "a", "c", "second"),
    ],
  };
  const laidOut = await layOut(diagram);
  const labels = laidOut.edges.map((one): Box => {
    const [x, y] = labelPosition(one);
    const w = (one.label?.lines[0]?.text.length ?? 0) * 12 * 0.6;
    return [x - w / 2, y - 7.2, w, 14.4];
  });
  const shapes = laidOut.shapes.map(({ id }) => boxOf(laidOut, id));
  expect(labels).toHaveLength(5);
  expect(overlapping([...labels, ...shapes])).toEqual([]);
});

test("the same diagram gives the same layout", async () => {
  expect(await layOut(MIXED)).toEqual(await layOut(MIXED));
});

test("an empty diagram stays empty", async () => {
  expect(await layOut({ shapes: [], edges: [] })).toEqual({
    shapes: [],
    edges: [],
  });
});
