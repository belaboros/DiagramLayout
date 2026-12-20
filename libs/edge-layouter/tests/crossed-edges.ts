// Counts the crossings between edges (spec 0002, "crossed edge") from the definition, independently of the algorithms.
import type { LayoutEdge, Point, Routes } from "../src/index.ts";

type Segment = [Point, Point];

/** Routes are rounded to 0.01, so a line that reaches less far beyond another one may only touch it. */
const TOUCH = 0.02;

/** Distance of a point from the endless line through a segment, with a sign for its side. */
function besides([[ax, ay], [bx, by]]: Segment, [x, y]: Point): number {
  const [dx, dy] = [bx - ax, by - ay];
  return (dx * (y - ay) - dy * (x - ax)) / Math.hypot(dx, dy);
}

function isSplit(line: Segment, [a, b]: Segment, depth: number): boolean {
  const [from, to] = [besides(line, a), besides(line, b)];
  return Math.min(from, to) < -depth && Math.max(from, to) > depth;
}

const segmentsOf = (route: readonly Point[]) =>
  route.slice(1).map((to, i): Segment => [route[i] ?? to, to]);

const doCross = (a: readonly Point[], b: readonly Point[], depth: number) =>
  segmentsOf(a).some((one) =>
    segmentsOf(b).some(
      (other) => isSplit(one, other, depth) && isSplit(other, one, depth),
    ),
  );

/** The pairs of edges that cross each other, as "id x id". */
export const crossedEdges = (
  edges: readonly LayoutEdge[],
  routes: Routes,
  depth = TOUCH,
): string[] =>
  edges.flatMap(({ id }, i) =>
    edges
      .slice(i + 1)
      .filter((other) =>
        doCross(routes[id] ?? [], routes[other.id] ?? [], depth),
      )
      .map((other) => `${id} x ${other.id}`),
  );
