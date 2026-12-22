// Layout Nodes with frames and grids, with the real ELK (spec 0007, AC-7, AC-8, AC-10, AC-11).
import type { Point } from "@diagram-layout/edge-layouter";
import { describe, expect, test } from "vitest";
import type { Diagram, DiagramEdge } from "../src/index.ts";
import { layOutNodes } from "../src/node-layout/lay-out-nodes.ts";
import {
  isRightAngled,
  layOut,
  offOutline,
  overlapping,
  overlaps,
} from "./node-layout-support.ts";
import {
  boxOf,
  edge,
  edgeOf,
  frame,
  grid,
  pointsOf,
  ROUTING,
  shape,
  type Box,
} from "./support.ts";

const link = (id: string, source: string, target: string) =>
  edge(id, source, target, [
    [0, 0],
    [1, 1],
  ]);

const BENT: Point[] = [
  [60, 50],
  [90, 70],
  [130, 50],
];

/** A frame F with the members m1 and m2 and a frame G in it, a grid, and shapes linked to their content. */
const DIAGRAM: Diagram = {
  shapes: [
    shape("a", [0, 0, 60, 30]),
    frame("F", [10, 10, 300, 300]),
    shape("m1", [20, 30, 40, 40], "F"),
    shape("m2", [40, 50, 40, 40], "F"),
    frame("G", [100, 100, 180, 150], "F"),
    grid("grid", [110, 110, 160, 110], "G"),
    shape("c1", [148, 136, 58, 54], "grid", "bar"),
    shape("c2", [210, 136, 50, 54], "grid", "bar"),
    shape("r1", [138, 150, 122, 36], "grid", "bar"),
    shape("hc", [148, 120, 112, 12], "grid", "heading"),
    shape("hr", [120, 150, 14, 36], "grid", "heading"),
    shape("b", [20, 20, 60, 30]),
  ],
  edges: [
    link("in", "a", "m1"),
    link("out", "m2", "b"),
    link("bar", "r1", "b"),
    link("column", "a", "c2"),
    link("frame", "a", "F"),
    link("parent", "F", "m2"),
    edge("inner", "m1", "m2", BENT, {
      placed: { source: { side: "right", at: 0.5 } },
    }),
  ],
};

const relative = (diagram: Diagram, id: string, to: string) => {
  const [x, y, w, h] = boxOf(diagram, id);
  const [ox, oy] = boxOf(diagram, to);
  return [x - ox, y - oy, w, h].map((value) => Math.round(value * 100) / 100);
};

const shapeOf = (diagram: Diagram, id: string) => {
  const found = diagram.shapes.find((one) => one.id === id);
  if (!found) throw new Error(id);
  return found;
};

function expectEndsOnShapes(diagram: Diagram, edges: readonly DiagramEdge[]) {
  for (const { id, source, target, points } of edges) {
    const [start, end] = [points[0], points.at(-1)];
    if (!start || !end) throw new Error(id);
    expect(offOutline(start, shapeOf(diagram, source)), id).toBeLessThan(0.05);
    expect(offOutline(end, shapeOf(diagram, target)), id).toBeLessThan(0.05);
  }
}

const inside = ([x, y, w, h]: Box, [ox, oy, ow, oh]: Box, padding: number) =>
  x >= ox + padding - 0.01 &&
  y >= oy + padding - 0.01 &&
  x + w <= ox + ow - padding + 0.01 &&
  y + h <= oy + oh - padding + 0.01;

const MEMBERS = ["m1", "m2", "G", "grid", "c1", "c2", "r1", "hc", "hr"];

describe.each(["down", "right", "up", "left"] as const)("%s", (direction) => {
  test("a frame that doesn't change moves as a whole", async () => {
    const laidOut = await layOut(DIAGRAM, { direction });
    for (const id of ["F", ...MEMBERS])
      expect(relative(laidOut, id, "F"), id).toEqual(
        relative(DIAGRAM, id, "F"),
      );
    const [dx, dy] = boxOf(laidOut, "F").map((v, i) => v - (i < 2 ? 10 : 0));
    const inner = edgeOf(laidOut, "inner");
    expect(inner).toEqual({
      ...edgeOf(DIAGRAM, "inner"),
      points: BENT.map(([x, y]) => [x + (dx ?? 0), y + (dy ?? 0)]),
    });
    expect(
      overlapping(["a", "b", "F"].map((id) => boxOf(laidOut, id))),
    ).toEqual([]);
  });

  test.each([
    ["keep", "keep"],
    ["keep", "relayout"],
    ["relayout", "keep"],
    ["relayout", "relayout"],
  ] as const)(
    "frames %s, grids %s: edges end at the members, with right angles",
    async (frames, grids) => {
      const laidOut = await layOut(DIAGRAM, { direction, frames, grids });
      const routed = laidOut.edges.filter(
        ({ id }) => id !== "inner" && id !== "parent",
      );
      expect(routed.filter((one) => !isRightAngled(one))).toEqual([]);
      expectEndsOnShapes(laidOut, routed);
    },
  );
});

test("a frame that is laid out has its members apart, inside its padding, and its label fits", async () => {
  const laidOut = await layOut(DIAGRAM, { frames: "relayout" });
  const boxes = ["m1", "m2", "G"].map((id) => boxOf(laidOut, id));
  expect(overlapping(boxes)).toEqual([]);
  const F = boxOf(laidOut, "F");
  for (const box of boxes) expect(inside(box, F, 10)).toBe(true);
  expect(inside(boxOf(laidOut, "grid"), boxOf(laidOut, "G"), 10)).toBe(true);
  // The label band of 20 below the members.
  const lowest = Math.max(...boxes.map(([, y, , h]) => y + h));
  expect(F[1] + F[3] - lowest).toBeGreaterThanOrEqual(29.99);
  expect(F[2]).toBeGreaterThanOrEqual(60);
  expect(edgeOf(laidOut, "inner").points).not.toEqual(BENT);
  expect(isRightAngled(edgeOf(laidOut, "inner"))).toBe(true);
  expect(isRightAngled(edgeOf(laidOut, "parent"))).toBe(true);
});

describe("the two options are independent", () => {
  const parts = ["c1", "c2", "r1", "hc", "hr"];

  test("a grid in a frame that is laid out moves as a whole", async () => {
    const laidOut = await layOut(DIAGRAM, { frames: "relayout" });
    for (const id of ["grid", ...parts])
      expect(relative(laidOut, id, "grid")).toEqual(
        relative(DIAGRAM, id, "grid"),
      );
  });

  test("a grid in a frame that doesn't change stays, whatever the option for grids", async () => {
    const laidOut = await layOut(DIAGRAM, { grids: "relayout" });
    expect(laidOut).toEqual(await layOut(DIAGRAM));
  });

  test("both are laid out: the grid gets its smallest size", async () => {
    const both = { frames: "relayout", grids: "relayout" } as const;
    const laidOut = await layOut(DIAGRAM, both);
    expect(boxOf(laidOut, "grid").slice(2)).toEqual([130, 100]);
    const box = boxOf(laidOut, "grid");
    for (const id of parts)
      expect(inside(boxOf(laidOut, id), box, 0), id).toBe(true);
  });

  test("a grid outside of frames is laid out while frames don't change", async () => {
    const shapes = DIAGRAM.shapes
      .filter(({ id }) => !["F", "G", "m1", "m2"].includes(id))
      .map((one) => (one.id === "grid" ? { ...one, parent: undefined } : one));
    const alone = {
      shapes: [
        ...shapes,
        frame("K", [0, 0, 90, 80]),
        shape("k", [20, 20, 30, 30], "K"),
      ],
      edges: [link("bar", "r1", "b"), link("k", "k", "b")],
    } as Diagram;
    const laidOut = await layOut(alone, { grids: "relayout" });
    expect(boxOf(laidOut, "grid").slice(2)).toEqual([130, 100]);
    expect(relative(laidOut, "k", "K")).toEqual([20, 20, 30, 30]);
  });
});

test("a container keeps its margins, and an empty frame its size", async () => {
  const diagram: Diagram = {
    shapes: [
      shape("box", [0, 0, 200, 150], undefined, "container"),
      shape("m", [20, 40, 50, 30], "box"),
      shape("n", [30, 50, 50, 30], "box"),
      frame("empty", [0, 0, 90, 70]),
    ],
    edges: [link("mn", "m", "n"), link("ne", "n", "empty")],
  };
  const laidOut = await layOut(diagram, { frames: "relayout" });
  const box = boxOf(laidOut, "box");
  const [m, n] = [boxOf(laidOut, "m"), boxOf(laidOut, "n")];
  expect(overlapping([m, n])).toEqual([]);
  expect(m[1] - box[1]).toBeGreaterThanOrEqual(40);
  expect(box[1] + box[3] - n[1] - n[3]).toBeGreaterThanOrEqual(70);
  expect(boxOf(laidOut, "empty").slice(2)).toEqual([90, 70]);
});

test("a layouter that leaves something out is an error that names it", async () => {
  const run = layOutNodes(DIAGRAM, {
    layouter: () =>
      Promise.resolve({ nodes: new Map(), ports: new Map(), edges: new Map() }),
    routing: ROUTING,
    options: {
      direction: "down",
      edges: "sharp",
      frames: "keep",
      grids: "keep",
    },
  });
  await expect(run).rejects.toThrow('The layout has no place for "a"');
});

test("the edge from a frame to its own member moves with a frame that doesn't change", async () => {
  const laidOut = await layOut(DIAGRAM);
  const [[x0, y0] = [0, 0], [x1, y1] = [0, 0]] = pointsOf(laidOut, "parent");
  expect([x1 - x0, y1 - y0]).toEqual([1, 1]);
});

test("edges to members in a row don't run through the members before them", async () => {
  const row = ["m1", "m2", "m3"].map((id, i) =>
    shape(id, [20 + i * 60, 20, 40, 30], "F"),
  );
  const diagram: Diagram = {
    shapes: [frame("F", [0, 0, 200, 80]), ...row, shape("a", [0, 0, 60, 30])],
    edges: ["m1", "m2", "m3"].map((id) => link(`to-${id}`, "a", id)),
  };
  const laidOut = await layOut(diagram, { direction: "right" });
  const crossed = laidOut.edges.flatMap(({ id, target, points }) =>
    points.slice(1).flatMap(([x1, y1], i) => {
      const [x0, y0] = points[i] ?? [x1, y1];
      const [x, y] = [Math.min(x0, x1), Math.min(y0, y1)];
      const line: Box = [x, y, Math.abs(x1 - x0), Math.abs(y1 - y0)];
      return row.flatMap((member) =>
        member.id !== target && overlaps(line, boxOf(laidOut, member.id))
          ? [`${id} through ${member.id}`]
          : [],
      );
    }),
  );
  expect(crossed).toEqual([]);
  expectEndsOnShapes(laidOut, laidOut.edges);
});

test("a stretch stays level when its ends are rounded to different hundredths", async () => {
  const laidOut = await layOutNodes(
    {
      shapes: [shape("a", [0, 0, 40, 40]), shape("b", [0, 0, 40, 40])],
      edges: [link("e", "a", "b")],
    },
    {
      // As ELK gives it for shapes with fractional sizes: the y differs by an inexact sum.
      layouter: () =>
        Promise.resolve({
          nodes: new Map([
            ["a", { x: 0, y: 0, w: 40, h: 40 }],
            ["b", { x: 100, y: 0, w: 40, h: 40 }],
          ]),
          ports: new Map(),
          edges: new Map([
            [
              "e",
              {
                points: [
                  [40, 14.1750001],
                  [100, 14.1749999],
                ],
              },
            ],
          ]),
        }),
      routing: ROUTING,
      options: {
        direction: "right",
        edges: "rounded",
        frames: "keep",
        grids: "keep",
      },
    },
  );
  expect(isRightAngled(edgeOf(laidOut, "e"))).toBe(true);
});
