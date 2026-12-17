// A loop around two shapes from one given point to another, for edges with placed ends.
import { LOOP_REACH } from "./lanes.ts";
import type { Silhouette } from "./silhouette.ts";
import type { Point, Side } from "./types.ts";

/** A point of an outline and the side on which the loop leaves it. */
export interface LoopEnd {
  point: Point;
  side: Side;
}

interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/**
 * Straight out from one end to a box around both shapes, along this box the shorter way, and in to the other
 * end. The shapes may be the same one.
 */
export function loopAround(
  [first, second]: [Silhouette, Silhouette],
  from: LoopEnd,
  to: LoopEnd,
): Point[] {
  const box = boxAround(first, second);
  const [start, end] = [outOf(from, box), outOf(to, box)];
  const path = [start, ...cornersBetween(start, end, box), end];
  return [from.point, ...path, to.point];
}

function boxAround(a: Silhouette, b: Silhouette): Box {
  return {
    left: Math.min(a.centre[0] - a.halfW, b.centre[0] - b.halfW) - LOOP_REACH,
    top: Math.min(a.centre[1] - a.halfH, b.centre[1] - b.halfH) - LOOP_REACH,
    right: Math.max(a.centre[0] + a.halfW, b.centre[0] + b.halfW) + LOOP_REACH,
    bottom: Math.max(a.centre[1] + a.halfH, b.centre[1] + b.halfH) + LOOP_REACH,
  };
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
