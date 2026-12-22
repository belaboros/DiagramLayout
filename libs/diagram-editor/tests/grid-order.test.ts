// Grid content "re-layout" with the real ELK (spec 0007, FR-9, AC-9).
import { expect, test } from "vitest";
import type { Diagram, DiagramShape } from "../src/index.ts";
import { arrangeGrid } from "../src/index.ts";
import { crossingsAt } from "../src/node-layout/grid-order.ts";
import { LOOKS } from "./looks.ts";
import { layOut } from "./node-layout-support.ts";
import { boxOf, edge, grid, shape } from "./support.ts";

const ROWS = ["r1", "r2", "r3", "r4"];
const DOTS = [
  { column: "c1", row: "r1" },
  { column: "c2", row: "r3" },
];

/** Rows (or columns) linked to a chain x1 → x2 → … that fixes the opposite order; r4 has no edge. */
function linked(bars: readonly string[]): Diagram {
  const box = grid("g", [0, 0, 300, 300], undefined, {
    columns: ["c1", "c2", "c3"],
    rows: ROWS,
    min: { w: 200, h: 220 },
    dots: { radius: 3, look: LOOKS.shape, at: DOTS },
  });
  if (box.role !== "grid") throw new Error("no grid");
  const places = arrangeGrid(box, box.grid).boxes;
  const parts = [...places].map(([id, { x, y, w, h }]) =>
    shape(id, [x, y, w, h], "g", id.startsWith("h") ? "heading" : "bar"),
  );
  // One target with ports in a fixed order: a frame that doesn't change.
  const frame: DiagramShape = shape(
    "f",
    [500, 0, 300, 300],
    undefined,
    "container",
  );
  const members = bars.map((bar, i) => {
    const place = 20 + 90 * (bars.length - 1 - i);
    return shape(`x-${bar}`, [500 + place, place, 40, 40], "f");
  });
  return {
    shapes: [box, ...parts, frame, ...members],
    edges: bars.map((bar) =>
      edge(`e-${bar}`, bar, `x-${bar}`, [
        [0, 0],
        [1, 1],
      ]),
    ),
  };
}

const gridOf = ({ shapes }: Diagram) => {
  const found = shapes.find(({ id }) => id === "g");
  if (found?.role !== "grid") throw new Error("no grid");
  return found;
};

test.each([
  ["rows", ["r1", "r2", "r3"], "right"],
  ["columns", ["c1", "c2", "c3"], "down"],
] as const)(
  "%s linked in the opposite order are put in the order without crossings",
  async (axis, bars, direction) => {
    const diagram = linked(bars);
    const grids = new Set(["g"]);
    const kept = await layOut(diagram, { direction });
    expect(crossingsAt(kept, grids)).toBeGreaterThan(0);

    const laidOut = await layOut(diagram, { direction, grids: "relayout" });
    expect(crossingsAt(laidOut, grids)).toBe(0);
    const after = gridOf(laidOut);
    expect([after.w, after.h]).toEqual([200, 220]);
    const present = axis === "rows" ? ROWS : [...bars];
    const linkedOrder = after.grid[axis].filter((id) =>
      (bars as readonly string[]).includes(id),
    );
    expect(linkedOrder).toEqual([...bars].toReversed());
    expect(new Set(after.grid[axis])).toEqual(new Set(present));
    expect(after.grid[axis]).toHaveLength(present.length);
    const other = axis === "rows" ? "columns" : "rows";
    expect(after.grid[other]).toEqual(gridOf(diagram).grid[other]);
    expect(after.grid.dots?.at).toEqual(DOTS);
    for (const [id, { x, y, w, h }] of arrangeGrid(after, after.grid).boxes) {
      const box = boxOf(laidOut, id);
      expect(box.map(Math.round), id).toEqual([x, y, w, h].map(Math.round));
    }
  },
);

test("bars that cause no crossing keep their order", async () => {
  const diagram = linked(["r1"]);
  const laidOut = await layOut(diagram, { grids: "relayout" });
  expect(gridOf(laidOut).grid.rows).toEqual(ROWS);
});

test("an edge between two bars is routed between their new places", async () => {
  const diagram = linked(["r1", "r2", "r3"]);
  const inner = edge("inner", "c1", "c3", [
    [0, 0],
    [1, 1],
  ]);
  const laidOut = await layOut(
    { ...diagram, edges: [...diagram.edges, inner] },
    { direction: "right", grids: "relayout" },
  );
  const [c1, c3] = [boxOf(laidOut, "c1"), boxOf(laidOut, "c3")];
  const points = laidOut.edges.find(({ id }) => id === "inner")?.points;
  expect(points?.[0]?.[0]).toBeCloseTo(c1[0] + c1[2], 1);
  expect(points?.at(-1)?.[0]).toBeCloseTo(c3[0], 1);
});
