// The places on two outlines between which a group of edges may run, and the lines through them.
import { exitPoint, insidePart, reachOf } from "./crossing.ts";
import { SHORTEST, usableReach, type Spread } from "./lanes.ts";
import { countCrossed, type Line } from "./obstacles.ts";
import { areApart, INEXACT, isInside } from "./overlap.ts";
import { pointOfEnd } from "./placed-end.ts";
import { cornerNormal, silhouetteOf, type Silhouette } from "./silhouette.ts";
import type { LayoutShape, Point, Side } from "./types.ts";

/** One place per this many units of a side, within these limits. */
const UNITS_PER_PLACE = 8;
const FEWEST_PLACES = 3;
const MOST_PLACES = 24;

/** A line from a placed end has to be deeper than this in the other shape. */
const GRAZE = 0.02;

const SIDES: readonly Side[] = ["top", "right", "bottom", "left"];
const SIDE_NORMALS: Record<Side, Point> = {
  top: [0, -1],
  right: [1, 0],
  bottom: [0, 1],
  left: [-1, 0],
};

interface Place {
  point: Point;
  /** Points away from the shape, square to the outline; its length has no meaning. */
  outwards: Point;
}

/** Evenly spaced places on each side of the box, put on the outline. */
export function placesOn(shape: LayoutShape): Place[] {
  const silhouette = silhouetteOf(shape);
  return SIDES.flatMap((side) => {
    const length = side === "top" || side === "bottom" ? shape.w : shape.h;
    const wanted = Math.ceil(length / UNITS_PER_PLACE);
    const count = Math.min(MOST_PLACES, Math.max(FEWEST_PLACES, wanted));
    return Array.from({ length: count }, (_, i): Place => {
      const point = pointOfEnd({ side, at: (i + 0.5) / count }, shape);
      const outwards = cornerNormal(silhouette, point) ?? SIDE_NORMALS[side];
      return { point, outwards };
    });
  });
}

/** Whether another shape reaches beyond this place, so that a line from here to it can leave the own shape. */
export function isFacing(
  { point, outwards }: Place,
  other: Silhouette,
): boolean {
  const [x, y] = [other.centre[0] - point[0], other.centre[1] - point[1]];
  return x * outwards[0] + y * outwards[1] + reachOf(other, outwards) > 0;
}

/** Where a group may run: one line per edge, from the first shape to the second. */
export interface Placement {
  lines: Line[];
  /** Whether the lines are closer together than wanted. */
  isSqueezed: boolean;
}

/**
 * Evenly spaced lines around the one through a point of each outline, from where they leave the first shape to
 * where they reach the second. If they don't fit, they move sideways and then closer together. Undefined if
 * a line would only graze a shape, if it is too short between a shape and the one around it, or if the lines
 * would be closer together than `narrowest`.
 */
export type PlaceThrough = (from: Point, to: Point) => Placement | undefined;

export function placementsBetween(
  first: Silhouette,
  second: Silhouette,
  spread: Spread,
  narrowest: number,
): PlaceThrough {
  const isOutwards = isInside(first, second);
  const isInwards = !isOutwards && isInside(second, first);
  const shortest = isOutwards || isInwards ? SHORTEST : 0;
  // The order of the lanes is that of center-to-center, which looks outwards.
  const turn = isInwards ? -1 : 1;
  return (from, to) => {
    const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
    const distance = Math.sqrt(dx * dx + dy * dy);
    if (distance === 0) return undefined;
    const there: Point = [dx / distance, dy / distance];
    const back: Point = [-there[0], -there[1]];
    const normal: Point = [-turn * there[1], turn * there[0]];
    const room = sharedRoom([first, second], from, normal);
    const shifts = shiftsWithin(room, spread, narrowest);
    if (!shifts) return undefined;
    const lines = shifts.values.map((shift): Line => {
      const through: Point = [
        from[0] + shift * normal[0],
        from[1] + shift * normal[1],
      ];
      return [
        leave(first, through, isInwards ? back : there),
        leave(second, through, isOutwards ? there : back),
      ];
    });
    const isLongEnough = ([start, end]: Line) =>
      (end[0] - start[0]) * there[0] + (end[1] - start[1]) * there[1] >
      shortest;
    if (!lines.every(isLongEnough)) return undefined;
    return { lines, isSqueezed: shifts.isSqueezed };
  };
}

/**
 * Straight lines between a placed end, which stays exactly where it is, and the outline of the other shape.
 * `isFirstPlaced` tells which of the two points is the placed one. Undefined if a line would run through one of
 * the two shapes, or if it is too short between shapes that are not apart.
 */
export function placementsAtEnd(
  first: Silhouette,
  second: Silhouette,
  isFirstPlaced: boolean,
): PlaceThrough {
  const [own, other] = isFirstPlaced ? [first, second] : [second, first];
  const shortest = areApart(own, other) ? 0 : SHORTEST;
  const isOutwards = isInside(own, other);
  const isInwards = !isOutwards && isInside(other, own);
  return (from, to) => {
    const [placed, aim] = isFirstPlaced ? [from, to] : [to, from];
    const [dx, dy] = [aim[0] - placed[0], aim[1] - placed[1]];
    const distance = Math.hypot(dx, dy);
    if (distance === 0) return undefined;
    const there: Point = [dx / distance, dy / distance];
    // Along the side of a shape, the point where a line reaches it would be arbitrary.
    const [enter, exit] = insidePart(other, placed, there, GRAZE) ?? [0, 0];
    const length = isOutwards ? exit : enter;
    if (length <= shortest) return undefined;
    const end: Point = [
      placed[0] + length * there[0],
      placed[1] + length * there[1],
    ];
    const line: Line = isFirstPlaced ? [placed, end] : [end, placed];
    if (!isInwards && countCrossed([line], [own], 0) > 0) return undefined;
    return { lines: [line], isSqueezed: false };
  };
}

const leave = (shape: Silhouette, [x, y]: Point, direction: Point) =>
  exitPoint(shape, [x - shape.centre[0], y - shape.centre[1]], direction);

/** How far a line through `from` may move along `normal`, at least and at most, so that it still crosses all shapes. */
function sharedRoom(
  shapes: readonly Silhouette[],
  from: Point,
  normal: Point,
): [least: number, most: number] {
  let [least, most] = [-Infinity, Infinity];
  for (const shape of shapes) {
    const offset =
      (shape.centre[0] - from[0]) * normal[0] +
      (shape.centre[1] - from[1]) * normal[1];
    const reach = usableReach(shape, normal);
    least = Math.max(least, offset - reach);
    most = Math.min(most, offset + reach);
  }
  return [least, most];
}

function shiftsWithin(
  [least, most]: [number, number],
  { count, gap }: Spread,
  narrowest: number,
): { values: number[]; isSqueezed: boolean } | undefined {
  if (count === 1)
    return least <= 0 && most >= 0
      ? { values: [0], isSqueezed: false }
      : undefined;
  const step = Math.min(gap, (most - least) / (count - 1));
  if (step < narrowest) return undefined;
  const half = (step * (count - 1)) / 2;
  const middle = Math.min(Math.max(0, least + half), most - half);
  return {
    values: Array.from({ length: count }, (_, i) => middle - half + i * step),
    isSqueezed: step < gap - INEXACT,
  };
}
