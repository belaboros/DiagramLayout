// Which of two stretches on the same line has to go to which side, so that moving them apart adds no crossing.
import type { Point } from "../types.ts";
import { otherAxis, type Axis } from "./job.ts";

/** A stretch of a route: from the point with this index to the next one. */
export interface Part {
  points: readonly Point[];
  index: number;
  axis: Axis;
}

/** Same position, up to rounding. */
const SAME = 0.01;

/**
 * Below 0 if `a` belongs on the side of smaller positions, above 0 if `b` does, and 0 if it doesn't matter. The
 * routes are followed from this stretch both ways to where they part.
 */
export function compare(a: Part, b: Part): number {
  const along = otherAxis(a.axis);
  const isUp = (part: Part) =>
    (part.points[part.index + 1]?.[along] ?? 0) >
    (part.points[part.index]?.[along] ?? 0);
  const [upA, upB] = [isUp(a), isUp(b)];
  const ahead = partingSide(walkFrom(a, upA), walkFrom(b, upB));
  const back = partingSide(walkFrom(a, !upA), walkFrom(b, !upB));
  if (ahead + back !== 0) return ahead + back;
  // The routes are the same, or cross in any case. Keeping `a` on its left all the way avoids needless crossings.
  const isLeftUp = a.axis === 0;
  return upA === isLeftUp ? 1 : -1;
}

/** A route from one end of a stretch on: its points, and the axis of the stretch before the first one. */
interface Walk {
  points: readonly Point[];
  axis: Axis;
}

/** The walk along a stretch and further, in the direction of the route or back. */
function walkFrom({ points, index, axis }: Part, isForward: boolean): Walk {
  const rest = isForward
    ? points.slice(index)
    : points.slice(0, index + 2).toReversed();
  return { points: rest, axis };
}

/** Where the first walk has to be, as seen at the start: -1 for smaller positions, 1 for larger ones, 0 for either. */
function partingSide(a: Walk, b: Walk): number {
  let { axis } = a;
  // Turning the same way twice swaps the sides; this undoes it at the end.
  let sign = 1;
  for (let i = 1; ; i++) {
    const along = otherAxis(axis);
    const [atA, atB] = [a.points[i], b.points[i]];
    const start = a.points[i - 1];
    if (!atA || !atB || !start) return 0;
    const isUp = atA[along] > start[along];
    const [turnA, turnB] = [turnAt(a, i, axis), turnAt(b, i, axis)];
    const further = (atA[along] - atB[along]) * (isUp ? 1 : -1);
    // The one that ends or turns first goes to the side it turns to.
    if (further < -SAME) return sign * turnA;
    if (further > SAME) return -sign * turnB;
    if (turnA !== turnB) return sign * Math.sign(turnA - turnB);
    if (turnA === 0) return 0;
    if (isUp === turnA > 0) sign = -sign;
    axis = along;
  }
}

/** The direction in which a walk turns at a point: -1, 1, or 0 at its end. */
function turnAt({ points }: Walk, i: number, axis: Axis): number {
  const [at, next] = [points[i], points[i + 1]];
  return at && next ? Math.sign(next[axis] - at[axis]) : 0;
}
