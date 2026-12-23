// A loop around two shapes from one given point to another, for edges with placed ends.
import { boxAround, type Box } from "./box.ts";
import { LOOP_REACH } from "./lanes.ts";
import type { Silhouette } from "./silhouette.ts";
import type { Point, Side } from "./types.ts";

/** A point of an outline and the side on which the loop leaves it. */
export interface LoopEnd {
  point: Point;
  side: Side;
}

/**
 * Straight out from one end to a box around both shapes, along this box the shorter way, and in to the other
 * end. The shapes may be the same one. The box lies `reach` away from them.
 */
export function loopAround(
  [first, second]: [Silhouette, Silhouette],
  from: LoopEnd,
  to: LoopEnd,
  reach = LOOP_REACH,
): Point[] {
  const box = boxAround([first, second], reach);
  const [start, end] = [outOf(from, box), outOf(to, box)];
  const path = [start, ...cornersBetween(start, end, box), end];
  return [from.point, ...path, to.point];
}

function outOf({ point, side }: LoopEnd, box: Box): Point {
  return side === "top" || side === "bottom"
    ? [point[0], box[side]]
    : [box[side], point[1]];
}

/** The corners on the shorter way along the border; clockwise if both ways are equally long. */
function cornersBetween(start: Point, end: Point, box: Box): Point[] {
  const around = 2 * (box.right - box.left + box.bottom - box.top);
  const along = alongBorder(start, box);
  const clockwise = (point: Point) =>
    (alongBorder(point, box) - along + around) % around;
  const distance = clockwise(end);
  const corners: Point[] = [
    [box.left, box.top],
    [box.right, box.top],
    [box.right, box.bottom],
    [box.left, box.bottom],
  ];
  const inOrder = corners.toSorted((a, b) => clockwise(a) - clockwise(b));
  return distance <= around / 2
    ? inOrder.filter((corner) => clockwise(corner) < distance)
    : inOrder.filter((corner) => clockwise(corner) > distance).toReversed();
}

/** How far a point of the border is from the top-left corner, clockwise. */
function alongBorder([x, y]: Point, { left, top, right, bottom }: Box): number {
  if (y === top) return x - left;
  if (x === right) return right - left + y - top;
  const half = right - left + bottom - top;
  return y === bottom ? half + right - x : half + right - left + bottom - y;
}
