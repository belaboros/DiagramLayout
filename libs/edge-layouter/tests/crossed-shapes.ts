// Counts the shapes an edge runs through (spec 0002, "crossed shape"), on sampled outlines and from the definition,
// independently of the algorithms.
import type {
  LayoutEdge,
  LayoutInput,
  LayoutShape,
  Point,
  Routes,
} from "../src/index.ts";
import { polygonOf } from "./support.ts";

/** A line that is no deeper in a shape only touches it. */
const TOUCH = 0.02;

/** Whether one box contains another; borders may touch. */
export function contains(outer: LayoutShape, inner: LayoutShape): boolean {
  const same = 1e-6;
  return (
    outer.x <= inner.x + same &&
    outer.y <= inner.y + same &&
    outer.x + outer.w >= inner.x + inner.w - same &&
    outer.y + outer.h >= inner.y + inner.h - same
  );
}

/** Whether an edge between `a` and `b` could cross the shape at all. */
function counts(shape: LayoutShape, a: LayoutShape, b: LayoutShape): boolean {
  const own = [a, b];
  if (own.some(({ id }) => id === shape.id)) return false;
  if (own.some((one) => contains(shape, one))) return false;
  const around = own.filter((one) => contains(one, shape));
  // Between a shape and the one around it, the other shapes in the outer one are in the way.
  return around.every((outer) =>
    own.some((one) => one.id !== outer.id && contains(outer, one)),
  );
}

type Segment = [Point, Point];

/** Whether the boxes of a line and a shape meet. */
function isNear([[x1, y1], [x2, y2]]: Segment, { x, y, w, h }: LayoutShape) {
  const isBeside =
    Math.max(x1, x2) < x ||
    Math.min(x1, x2) > x + w ||
    Math.max(y1, y2) < y ||
    Math.min(y1, y2) > y + h;
  return !isBeside;
}

/** Whether a line is somewhere more than `depth` inside the outline: whether it crosses the outline shrunk by that. */
function runsInside(line: Segment, shape: LayoutShape, depth: number): boolean {
  if (shape.w === 0 || shape.h === 0 || !isNear(line, shape)) return false;
  const polygon = polygonOf(shape);
  let [from, to] = [0, 1];
  for (const [i, [ax, ay]] of polygon.entries()) {
    const [bx, by] = polygon[(i + 1) % polygon.length] ?? [ax, ay];
    const length = Math.hypot(bx - ax, by - ay);
    if (length < 1e-9) continue;
    // How far both ends are on the inner side of this piece of the outline, less the depth.
    const [start, end] = line.map(
      ([x, y]) =>
        ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / length - depth,
    ) as Point;
    if (Math.max(start, end) <= 0) return false;
    if (start < 0) from = Math.max(from, start / (start - end));
    if (end < 0) to = Math.min(to, start / (start - end));
  }
  return from < to;
}

/** Whether a route runs through a shape, more than `depth` units deep. */
export const runsThrough = (
  route: readonly Point[],
  shape: LayoutShape,
  depth = TOUCH,
): boolean =>
  route.slice(1).some((to, i) => {
    const from = route[i] ?? to;
    return runsInside([from, to], shape, depth);
  });

/** The ids of the shapes a route of this edge crosses. */
export function crossedShapes(
  shapes: readonly LayoutShape[],
  edge: LayoutEdge,
  route: readonly Point[],
  depth = TOUCH,
): string[] {
  const source = shapes.find(({ id }) => id === edge.source);
  const target = shapes.find(({ id }) => id === edge.target);
  if (!source || !target) throw new Error(`"${edge.id}" has a missing shape`);
  return shapes
    .filter((shape) => counts(shape, source, target))
    .filter((shape) => runsThrough(route, shape, depth))
    .map(({ id }) => id);
}

/** Crossed shapes, summed over the edges that aren't kept. */
export const countCrossed = (
  { shapes, edges }: LayoutInput,
  routes: Routes,
  keep: readonly string[] = [],
): number =>
  edges
    .filter(({ id }) => !keep.includes(id))
    .map((edge) => crossedShapes(shapes, edge, routes[edge.id] ?? []).length)
    .reduce((sum, count) => sum + count, 0);
