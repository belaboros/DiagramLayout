// The shapes that are in the way of a group of edges.
import { furthestPoint, insidePart, reachOf } from "./crossing.ts";
import { isInside } from "./overlap.ts";
import { distanceToOutline } from "./placed-end.ts";
import type { Silhouette } from "./silhouette.ts";
import type { Point } from "./types.ts";

/** A line crosses a shape if it is deeper inside, over a longer part, than rounding could cause. */
const TOUCH = 0.02;
/** This deep inside and this far from the ends of the line, there is no doubt. */
const CLEAR = 0.05;
/** Wanted distance of a moved edge from other shapes. */
const CLEARANCE = 5;

/**
 * The shapes near two others that an edge between them could cross: not the two themselves, nor shapes around or
 * inside one of them. If one of the two contains the other, the other shapes in it do count.
 */
export function obstaclesBetween(
  first: Silhouette,
  second: Silhouette,
  all: readonly Silhouette[],
): Silhouette[] {
  const own = [first, second];
  return all.filter(
    (shape) => isInTheWay(shape, own) && meetsBoxAround(own, shape),
  );
}

/** Whether an edge between the two shapes in `own` could cross this one, wherever it is. */
export function isInTheWay(
  shape: Silhouette,
  own: readonly Silhouette[],
): boolean {
  return (
    !own.includes(shape) &&
    shape.halfW > 0 &&
    shape.halfH > 0 &&
    !own.some((one) => isInside(one, shape)) &&
    own.every(
      (one, i) =>
        !isInside(shape, one) ||
        own.some((other, k) => k !== i && isInside(other, one)),
    )
  );
}

/** Whether a shape reaches into the box around all of `own`, or close to it. */
function meetsBoxAround(
  own: readonly Silhouette[],
  { centre: [x, y], ...size }: Silhouette,
): boolean {
  const [halfW, halfH] = [size.halfW + CLEARANCE, size.halfH + CLEARANCE];
  return (
    own.some(({ centre, halfW: half }) => centre[0] - half < x + halfW) &&
    own.some(({ centre, halfW: half }) => centre[0] + half > x - halfW) &&
    own.some(({ centre, halfH: half }) => centre[1] - half < y + halfH) &&
    own.some(({ centre, halfH: half }) => centre[1] + half > y - halfH)
  );
}

/** A straight line from outline to outline. */
export type Line = [from: Point, to: Point];

/**
 * Counts the shapes that lines cross, each once per line. Stops when the count is above `limit`. Shapes that were
 * crossed move to the front of the list, because they often block the next line too.
 */
export function countCrossed(
  lines: readonly Line[],
  obstacles: Silhouette[],
  limit: number,
): number {
  let count = 0;
  for (const line of lines) {
    const ray = rayOf(line);
    let front = 0;
    for (let i = 0; i < obstacles.length; i++) {
      const obstacle = obstacles[i];
      if (!obstacle || !isCrossed(ray, obstacle)) continue;
      // A swap, because moving all others along takes longer than it saves.
      obstacles[i] = obstacles[front] ?? obstacle;
      obstacles[front] = obstacle;
      front += 1;
      count += 1;
      if (count > limit) return count;
    }
  }
  return count;
}

/** Counts the shapes that lines cross or come too close to, each once per line. Stops like `countCrossed`. */
export function countTooClose(
  lines: readonly Line[],
  obstacles: readonly Silhouette[],
  limit: number,
): number {
  let count = 0;
  for (const line of lines) {
    const ray = rayOf(line);
    for (const obstacle of obstacles) {
      if (!isTooClose(ray, obstacle)) continue;
      count += 1;
      if (count > limit) return count;
    }
  }
  return count;
}

/** A line with what the tests of every shape need. */
interface Ray {
  from: Point;
  /** Its length is 1. */
  direction: Point;
  length: number;
  middle: Point;
  halfX: number;
  halfY: number;
}

function rayOf([from, to]: Line): Ray {
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const length = Math.sqrt(dx * dx + dy * dy);
  return {
    from,
    direction: length === 0 ? [1, 0] : [dx / length, dy / length],
    length,
    middle: [from[0] + dx / 2, from[1] + dy / 2],
    halfX: Math.abs(dx) / 2,
    halfY: Math.abs(dy) / 2,
  };
}

/** Whether the boxes of a line and a shape are less than `margin` apart in both directions. */
const isBeside = (
  { middle, halfX, halfY }: Ray,
  { centre, halfW, halfH }: Silhouette,
  margin: number,
) =>
  Math.abs(centre[0] - middle[0]) < halfW + halfX + margin &&
  Math.abs(centre[1] - middle[1]) < halfH + halfY + margin;

/**
 * A quick test that finds most crossed shapes. Every outline contains the diamond between the middles of its
 * sides, so a line crosses the shape if its point nearest to the centre is clearly in there.
 */
function isClearlyCrossed(
  { from, direction: [dx, dy], length }: Ray,
  { centre, halfW, halfH }: Silhouette,
): boolean {
  const [x, y] = [centre[0] - from[0], centre[1] - from[1]];
  const along = x * dx + y * dy;
  if (along < CLEAR || along > length - CLEAR) return false;
  const across = Math.abs(y * dx - x * dy);
  const beyond = across * (Math.abs(dy) * halfH + Math.abs(dx) * halfW);
  return halfW * halfH - beyond > CLEAR * (halfW + halfH);
}

function isCrossed(ray: Ray, shape: Silhouette): boolean {
  if (!isBeside(ray, shape, 0)) return false;
  if (isClearlyCrossed(ray, shape)) return true;
  const part = insidePart(shape, ray.from, ray.direction, TOUCH);
  if (!part) return false;
  return Math.min(ray.length, part[1]) - Math.max(0, part[0]) > TOUCH;
}

function isTooClose(ray: Ray, shape: Silhouette): boolean {
  if (!isBeside(ray, shape, CLEARANCE)) return false;
  const { from, direction, length } = ray;
  const [dx, dy] = direction;
  const [x, y] = [shape.centre[0] - from[0], shape.centre[1] - from[1]];
  // The centre is this far beside the endless line, in the direction of (-dy, dx).
  const offset = y * dx - x * dy;
  const gap = Math.abs(offset) - reachOf(shape, [-dy, dx]);
  if (gap >= CLEARANCE) return false;
  // Where the endless line is inside the shape, or the one point where it is nearest to it.
  const [enter, leave] = insidePart(shape, from, direction, 0) ?? [];
  const nearest = () => {
    const side = Math.sign(offset);
    const [px, py] = furthestPoint(shape, [side * dy, -side * dx]);
    return (x + px) * dx + (y + py) * dy;
  };
  const [first, last] = [enter ?? nearest(), leave ?? nearest()];
  if (last >= 0 && first <= length) return true;
  // The line ends before it gets there, so its nearest point is an end.
  const along = last < 0 ? 0 : length;
  const end: Point = [from[0] + along * dx, from[1] + along * dy];
  return distanceToOutline(end, shape) < CLEARANCE;
}
