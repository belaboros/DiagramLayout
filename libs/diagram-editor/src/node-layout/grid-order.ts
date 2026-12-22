// Grids that are laid out anew: the smallest size, and the bars in the order in which fewer edges cross (FR-9).
import type { Point } from "@diagram-layout/edge-layouter";
import { sameBox } from "../edits/boxes.ts";
import { arrangeGrid } from "../edits/grids.ts";
import { withShapes } from "../edits/routes.ts";
import type { Routing } from "../edits/routing.ts";
import type { Diagram, DiagramShape } from "../model/diagram.ts";
import { portId } from "./ports.ts";
import type { PlacedGraph } from "./types.ts";

export interface BarOrder {
  columns: readonly string[];
  rows: readonly string[];
}

/** The bars with a port in the order of their ports; the others keep their places in the list. */
function reordered(
  bars: readonly string[],
  placeOf: (bar: string) => number | undefined,
): string[] {
  const places = new Map(
    bars.flatMap((bar) => {
      const place = placeOf(bar);
      return place === undefined ? [] : [[bar, place] as const];
    }),
  );
  const sorted = [...places].toSorted(([, a], [, b]) => a - b);
  const next = sorted.values();
  return bars.map((bar) =>
    places.has(bar) ? (next.next().value?.[0] ?? bar) : bar,
  );
}

/** The order that the layouter gave the free ports of each of these grids. */
export function orderFromPorts(
  { shapes }: Diagram,
  grids: ReadonlySet<string>,
  { ports }: PlacedGraph,
): Map<string, BarOrder> {
  return new Map(
    shapes.flatMap((shape) => {
      if (shape.role !== "grid" || !grids.has(shape.id)) return [];
      const { columns, rows } = shape.grid;
      const order = {
        columns: reordered(
          columns,
          (bar) => ports.get(portId(bar, "bottom"))?.[0],
        ),
        rows: reordered(rows, (bar) => ports.get(portId(bar, "right"))?.[1]),
      };
      return [[shape.id, order]];
    }),
  );
}

/** The diagram with these grids at their smallest size, with evenly spread bars in the given order. */
export function withGrids(
  diagram: Diagram,
  grids: ReadonlySet<string>,
  orders: ReadonlyMap<string, BarOrder>,
  routing: Routing,
): Diagram {
  const byId = new Map(diagram.shapes.map((shape) => [shape.id, shape]));
  const changed = new Map<string, DiagramShape>();
  for (const id of grids) {
    const shape = byId.get(id);
    if (shape?.role !== "grid") continue;
    const sizes = { ...shape.grid, ...orders.get(id) };
    const arranged = { ...shape, ...sizes.min, grid: sizes };
    changed.set(id, arranged);
    for (const [part, box] of arrangeGrid(arranged, sizes).boxes) {
      const bar = byId.get(part);
      if (bar && !sameBox(bar, box)) changed.set(part, { ...bar, ...box });
    }
  }
  return withShapes(diagram, changed, routing);
}

type Stretch = readonly [from: Point, to: Point];

const stretchesOf = (points: readonly Point[]): Stretch[] =>
  points.slice(1).map((to, i) => [points[i] ?? to, to]);

const isBetween = (value: number, a: number, b: number) =>
  value > Math.min(a, b) && value < Math.max(a, b);

/** Whether a horizontal and a vertical stretch cross; touching is not crossing. */
function cross([a, b]: Stretch, [c, d]: Stretch): boolean {
  const isAcross = (s: Point, t: Point, u: Point, v: Point) =>
    s[1] === t[1] &&
    u[0] === v[0] &&
    isBetween(u[0], s[0], t[0]) &&
    isBetween(s[1], u[1], v[1]);
  return isAcross(a, b, c, d) || isAcross(c, d, a, b);
}

/** How often the edges to the bars of these grids cross each other. */
export function crossingsAt(
  { shapes, edges }: Diagram,
  grids: ReadonlySet<string>,
): number {
  const bars = new Set(
    shapes.flatMap(({ id, parent = "" }) => (grids.has(parent) ? [id] : [])),
  );
  const routes = edges
    .filter(({ source, target }) => bars.has(source) !== bars.has(target))
    .map(({ points }) => stretchesOf(points));
  let count = 0;
  for (const [i, route] of routes.entries())
    for (const other of routes.slice(i + 1))
      for (const stretch of route)
        count += other.filter((one) => cross(stretch, one)).length;
  return count;
}
