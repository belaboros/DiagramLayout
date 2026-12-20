// The routes of the edges between two shapes, side by side. Every lane runs from the first shape to the second.
import { exitPoint, reachOf } from "./crossing.ts";
import { areApart, INEXACT, isInside } from "./overlap.ts";
import type { Silhouette } from "./silhouette.ts";
import type { Point } from "./types.ts";

export type Lanes = Point[][];

export interface Spread {
  /** Number of lanes. */
  count: number;
  /** Wanted distance between them. */
  gap: number;
}

/** A shorter route from a shape to the one around it would hardly be visible; a loop replaces it. */
export const SHORTEST = 10;
/** Centres closer than this count as the same. */
const SAME_CENTRE = 0.01;
/** How far the innermost loop lies from both shapes. */
export const LOOP_REACH = 20;
/** Smallest height of a loop, for shapes that are flat or only a point. */
const LOOP_HEIGHT = 10;

const UP: Point = [0, -1];
const RIGHT: Point = [1, 0];

/** Straight lines where they are visible, otherwise loops. */
export function lanesBetween(
  first: Silhouette,
  second: Silhouette,
  spread: Spread,
): Lanes {
  if (areApart(first, second)) return straightLanes(first, second, spread);
  return (
    outwardLanes(first, second, spread) ?? loopLanes(first, second, spread)
  );
}

/** Straight lines between two shapes that are apart. */
function straightLanes(
  first: Silhouette,
  second: Silhouette,
  spread: Spread,
): Lanes {
  const direction = directionBetween(first, second);
  const back: Point = [-direction[0], -direction[1]];
  return sidewaysShifts(first, second, direction, spread).map((shift) => [
    exitPoint(first, shift, direction),
    exitPoint(second, shift, back),
  ]);
}

/**
 * Straight lines from a shape outwards to the border of the shape around it, away from the outer centre.
 * Undefined if neither lies inside the other, or if a line would be too short.
 */
function outwardLanes(
  first: Silhouette,
  second: Silhouette,
  spread: Spread,
): Lanes | undefined {
  const firstInside = isInside(first, second);
  if (!firstInside && !isInside(second, first)) return undefined;
  const [inner, outer] = firstInside ? [first, second] : [second, first];
  const direction = directionBetween(outer, inner);
  const shifts = sidewaysShifts(inner, outer, direction, spread);
  const lanes = shifts.map((shift): [Point, Point] => [
    exitPoint(inner, shift, direction),
    exitPoint(outer, shift, direction),
  ]);
  // Measured along the direction: negative where the inner outline sticks out of the outer one.
  const isShort = ([from, to]: [Point, Point]) =>
    (to[0] - from[0]) * direction[0] + (to[1] - from[1]) * direction[1] <
    SHORTEST - INEXACT;
  if (lanes.some(isShort)) return undefined;
  return firstInside ? lanes : lanes.map((lane) => lane.toReversed());
}

/**
 * Loops of three segments to the right of both shapes, which may be the same one. Each further loop lies one
 * gap further out, and starts and ends further apart, so loops don't cross.
 */
function loopLanes(
  first: Silhouette,
  second: Silhouette,
  { count, gap }: Spread,
): Lanes {
  const isFirstAbove = first.centre[1] <= second.centre[1] + INEXACT;
  const [upper, lower] = isFirstAbove ? [first, second] : [second, first];
  const right = Math.max(
    first.centre[0] + first.halfW,
    second.centre[0] + second.halfW,
  );
  return Array.from({ length: count }, (_, i) => {
    // Between half way from the centre to the top or bottom, and the top or bottom itself.
    const part = (1 + i / count) / 2;
    const start = exitPoint(upper, [0, -part * upper.halfH], RIGHT);
    const end = exitPoint(lower, [0, part * lower.halfH], RIGHT);
    const missing = Math.max(0, LOOP_HEIGHT - (end[1] - start[1]));
    const x = right + LOOP_REACH + i * gap;
    const lane: Point[] = [
      start,
      [x, start[1] - missing / 2],
      [x, end[1] + missing / 2],
      end,
    ];
    return isFirstAbove ? lane : lane.toReversed();
  });
}

/** From centre to centre with length 1; upwards if both are the same. */
function directionBetween(from: Silhouette, to: Silhouette): Point {
  return directionTo(from.centre, to.centre);
}

/** From point to point with length 1; upwards if both are the same. */
export function directionTo(from: Point, to: Point): Point {
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const length = Math.hypot(dx, dy);
  return length < SAME_CENTRE ? UP : [dx / length, dy / length];
}

/** How far from the centre a line with this normal still clearly crosses the shape, instead of grazing it. */
export function usableReach(silhouette: Silhouette, normal: Point): number {
  const reach = reachOf(silhouette, normal);
  return reach - Math.min(1, reach / 10);
}

/** Where each lane passes the centres: evenly spaced, and so close that every lane crosses both shapes. */
function sidewaysShifts(
  a: Silhouette,
  b: Silhouette,
  [dx, dy]: Point,
  { count, gap }: Spread,
): Point[] {
  const normal: Point = [-dy, dx];
  const usable = Math.min(usableReach(a, normal), usableReach(b, normal));
  const step = count > 1 ? Math.min(gap, (2 * usable) / (count - 1)) : 0;
  return Array.from({ length: count }, (_, i): Point => {
    const shift = (i - (count - 1) / 2) * step;
    return [normal[0] * shift, normal[1] * shift];
  });
}
