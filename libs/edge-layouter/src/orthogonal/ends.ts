// Where a route may leave or reach a shape, and how it gets from the box of the shape to the drawn outline.
import type { Box } from "../box.ts";
import { exitPoint } from "../crossing.ts";
import { INEXACT } from "../overlap.ts";
import type { Point } from "../types.ts";
import type { Direction, Gate } from "./find-way.ts";
import {
  crossesBox,
  rangeOf,
  stretchesOf,
  type Job,
  type JobEnd,
} from "./job.ts";
import { indexOf, round, type Grid } from "./lines.ts";

/** Wanted distance of an end from the corners of its side. */
const INSET = 6;
/** Cost per unit away from the middle of the side. */
const OFF_CENTRE = 0.15;

const DIRECTIONS = { top: 0, right: 1, bottom: 2, left: 3 } as const;
const STEPS: readonly Point[] = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];

/** How far ends keep from the corners of a side of this length. */
export const insetOf = (length: number) => Math.min(INSET, length / 4);

export const opposite = (direction: Direction) =>
  ((direction + 2) % 4) as Direction;

/** All places of the grid where a route may leave or reach the shape at one end. */
export function gatesOf(
  grid: Grid,
  { source, target, outer }: Job,
  end: JobEnd,
): Gate[] {
  const isOuter = end === outer;
  const other = end === source ? target : source;
  const avoided = isOuter || other === outer ? undefined : other.box;
  const sides = end.placed
    ? [DIRECTIONS[end.placed.side]]
    : ([0, 1, 2, 3] as const);
  return sides
    .flatMap((side) => gatesOnSide(grid, end, side, avoided))
    .map((gate) =>
      isOuter ? { ...gate, direction: opposite(gate.direction) } : gate,
    );
}

/** Leaves out places where the way from the box to the outline would run through the avoided box. */
function gatesOnSide(
  grid: Grid,
  end: JobEnd,
  side: Direction,
  avoided: Box | undefined,
): Gate[] {
  const { box, silhouette, placed } = end;
  // Along the top and bottom, x changes.
  const axis = side % 2 === 0 ? 0 : 1;
  const [lines, others] = axis === 0 ? [grid.xs, grid.ys] : [grid.ys, grid.xs];
  const [from, to] = rangeOf(box, axis);
  const inset = insetOf(to - from);
  const border = [box.top, box.right, box.bottom, box.left][side] ?? 0;
  const across = indexOf(others, round(border));
  const gateAt = (index: number, cost: number): Gate => {
    const [column, row] = axis === 0 ? [index, across] : [across, index];
    return { column, row, direction: side, cost };
  };
  if (placed) return [gateAt(indexOf(lines, round(placed.point[axis])), 0)];
  const first = indexOf(lines, from + inset - INEXACT);
  const last = indexOf(lines, to - inset + INEXACT);
  return Array.from(lines.subarray(first, last)).flatMap((at, i) => {
    const onBox: Point = axis === 0 ? [at, border] : [border, at];
    const [x, y] = outlinePoint(silhouette, onBox, side);
    const depth = Math.abs(x - onBox[0]) + Math.abs(y - onBox[1]);
    const off = Math.abs(at - (from + to) / 2) * OFF_CENTRE;
    if (depth > 0 && avoided && runsThrough([onBox, [x, y]], avoided))
      return [];
    return [gateAt(first + i, off + depth)];
  });
}

const runsThrough = (points: readonly Point[], box: Box) =>
  stretchesOf(points).some((stretch) => crossesBox(stretch, box));

/** Where a line through a point of the box, in a direction, leaves the drawn outline. */
function outlinePoint(
  silhouette: JobEnd["silhouette"],
  point: Point,
  direction: Direction,
): Point {
  const { centre, halfW, halfH } = silhouette;
  const through: Point =
    direction % 2 === 0
      ? [clamp(point[0] - centre[0], halfW), 0]
      : [0, clamp(point[1] - centre[1], halfH)];
  const exit = exitPoint(silhouette, through, STEPS[direction] ?? [0, 0]);
  return direction % 2 === 0 ? [point[0], exit[1]] : [exit[0], point[1]];
}

const clamp = (value: number, most: number) =>
  Math.min(most, Math.max(-most, value));

/** The first point of a route, moved along its first stretch from the box to the outline. */
export function fitEnd(
  { box, silhouette, placed }: JobEnd,
  point: Point,
  next: Point,
): Point {
  if (placed) return placed.point;
  const isVertical = point[0] === next[0];
  const [border, first, last] = isVertical
    ? [point[1], box.top, box.bottom]
    : [point[0], box.left, box.right];
  const isFirst = Math.abs(border - first) <= Math.abs(border - last);
  const isAhead = isVertical ? next[1] >= point[1] : next[0] >= point[0];
  // A flat shape has both sides in one place; then the way tells which one it leaves.
  const atFirst = first === last ? !isAhead : isFirst;
  if (isVertical) return outlinePoint(silhouette, point, atFirst ? 0 : 2);
  return outlinePoint(silhouette, point, atFirst ? 3 : 1);
}
