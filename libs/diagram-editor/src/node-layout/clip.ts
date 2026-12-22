// Ends of right-angled routes: from the box of a shape to its outline, and points that are no corners.
import type { Outline, Point } from "@diagram-layout/edge-layouter";
import type { Box } from "../model/diagram.ts";
import { centreOf } from "../model/measures.ts";

/**
 * How far the outline is inside the box, at `offset` from the middle of a side; `half` is half that side and
 * `across` half the other one.
 */
function depthAt(
  outline: Outline,
  offset: number,
  half: number,
  across: number,
): number {
  const from = Math.min(Math.abs(offset), half);
  if (half <= 0) return 0;
  switch (outline.kind) {
    case "diamond":
      return (across * from) / half;
    case "ellipse":
      return across - across * Math.sqrt(1 - (from / half) ** 2);
    default: {
      const most = Math.min(half, across);
      const radius =
        outline.kind === "rect" ? Math.min(outline.radius, most) : most;
      const inCorner = Math.max(0, from - (half - radius));
      return radius - Math.sqrt(Math.max(0, radius ** 2 - inCorner ** 2));
    }
  }
}

/** The end of a route moved from the box to the outline, along the stretch that ends there. */
export function onOutline(
  end: Point,
  next: Point,
  shape: Box & { outline: Outline },
): Point {
  const { w, h, outline } = shape;
  const [dx, dy] = centreOf(shape).map((c, i) => (end[i] ?? c) - c) as Point;
  const isUpright = Math.abs(end[0] - next[0]) < Math.abs(end[1] - next[1]);
  if (isUpright) {
    const depth = depthAt(outline, dx, w / 2, h / 2);
    return [end[0], end[1] - Math.sign(dy) * depth];
  }
  const depth = depthAt(outline, dy, h / 2, w / 2);
  return [end[0] - Math.sign(dx) * depth, end[1]];
}

const NEAR = 0.005;
const isNear = (a: number, b: number) => Math.abs(a - b) < NEAR;

/** Without repeated points and without points in the middle of a horizontal or vertical stretch. */
export function corners(points: readonly Point[]): Point[] {
  const kept: Point[] = [];
  for (const point of points) {
    const [last, before] = [kept.at(-1), kept.at(-2)];
    if (last && isNear(last[0], point[0]) && isNear(last[1], point[1]))
      continue;
    const isStraight =
      last &&
      before &&
      [0, 1].some((axis) =>
        [last, point].every((p) => isNear(p[axis] ?? 0, before[axis] ?? 0)),
      );
    if (isStraight) kept.pop();
    kept.push(point);
  }
  return kept;
}

/** Two neighbouring coordinates that were rounded apart: 0.01, and a bit more for inexact sums. */
const ROUNDED_APART = 0.015;

/** The rounded points with stretches that are exactly horizontal or vertical again. */
export function squared(points: readonly Point[]): Point[] {
  const result: Point[] = [];
  for (const [x, y] of points) {
    const last = result.at(-1);
    const isOff = (a: number, b = Infinity) => Math.abs(a - b) < ROUNDED_APART;
    result.push([
      last && isOff(x, last[0]) ? last[0] : x,
      last && isOff(y, last[1]) ? last[1] : y,
    ]);
  }
  return result;
}
