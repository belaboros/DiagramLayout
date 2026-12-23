// What the steps of the orthogonal algorithm share: an edge to route, and the straight stretches of a route.
import type { Box } from "../box.ts";
import type { Silhouette } from "../silhouette.ts";
import type { LayoutEdge, LayoutShape, PlacedEnd, Point } from "../types.ts";

/** Wanted distance of a route from other shapes. */
export const CLEARANCE = 5;
/** Wanted distance from its own shapes where it passes them, so that its last stretch is longer than an arrowhead. */
export const OWN_CLEARANCE = 10;

/** A shape with its box. */
export interface Site {
  shape: LayoutShape;
  silhouette: Silhouette;
  box: Box;
}

/** A place on the outline that the user chose for an end. */
interface PlacedPoint extends PlacedEnd {
  point: Point;
}

export interface JobEnd extends Site {
  placed: PlacedPoint | undefined;
}

/** An edge to route. */
export interface Job {
  edge: LayoutEdge;
  source: JobEnd;
  target: JobEnd;
  /** The end whose shape contains the other one. The route stays inside. */
  outer: JobEnd | undefined;
  /**
   * Across the part between the two shapes in which straight edges would run too close together. The edges have room
   * if they bend there.
   */
  narrow: Stretch | undefined;
  /** The shapes in the way. */
  obstacles: readonly Obstacle[];
}

/** A line on which a route may run. */
export interface Line {
  at: number;
  /** How much of it lies in shapes. */
  blocked: number;
}

export interface Obstacle {
  box: Box;
  /** Where the lines beside it are, along x and y. Lines that another shape covers are left out. */
  beside: [Line[], Line[]];
}

/** The place of a stretch, 0 for x and 1 for y: vertical stretches have an x, and run along y. */
export type Axis = 0 | 1;

/** A horizontal or vertical part of a route, between two neighbouring points. */
export interface Stretch {
  axis: Axis;
  at: number;
  from: number;
  to: number;
}

/** The same for all edges between two shapes. */
export const pairOf = ({ source, target }: LayoutEdge) =>
  JSON.stringify(source < target ? [source, target] : [target, source]);

export function groupByPair<T>(
  items: readonly T[],
  edgeOf: (item: T) => LayoutEdge,
): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const pair = pairOf(edgeOf(item));
    const group = groups.get(pair);
    if (group) group.push(item);
    else groups.set(pair, [item]);
  }
  return groups;
}

export const otherAxis = (axis: Axis): Axis => (axis === 0 ? 1 : 0);

/** The stretches of a route. Slanted parts, which only routes of other algorithms have, are left out. */
export function stretchesOf(points: readonly Point[]): Stretch[] {
  return points.slice(1).flatMap((point, i): Stretch[] => {
    const before = points[i] ?? point;
    const axis = before[0] === point[0] ? 0 : 1;
    if (before[axis] !== point[axis]) return [];
    const along = otherAxis(axis);
    const [from, to] = [before[along], point[along]];
    return [
      {
        axis,
        at: point[axis],
        from: Math.min(from, to),
        to: Math.max(from, to),
      },
    ];
  });
}

/** The first and last position of a box along an axis. */
export const rangeOf = (box: Box, axis: Axis): [number, number] =>
  axis === 0 ? [box.left, box.right] : [box.top, box.bottom];

/** The same route without points that repeat or lie on a straight way. */
export function withoutNeedless(points: readonly Point[]): Point[] {
  const kept: Point[] = [];
  for (const point of points) {
    const [before, last] = [kept.at(-2), kept.at(-1)];
    if (last && last[0] === point[0] && last[1] === point[1]) continue;
    const isOnWay = ([0, 1] as const).some(
      (axis) => before?.[axis] === point[axis] && last?.[axis] === point[axis],
    );
    if (isOnWay) kept.pop();
    kept.push(point);
  }
  return kept;
}

export function crossesBox({ axis, at, from, to }: Stretch, box: Box): boolean {
  const [low, high] = rangeOf(box, axis);
  const [first, last] = rangeOf(box, otherAxis(axis));
  return at > low && at < high && from < last && to > first;
}
