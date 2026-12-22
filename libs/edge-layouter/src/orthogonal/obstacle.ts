// The shapes in the way of an edge, with the lines beside them that are worth a try.
import { isInTheWay } from "../obstacles.ts";
import type { Silhouette } from "../silhouette.ts";
import {
  otherAxis,
  rangeOf,
  type Axis,
  type Line,
  type Obstacle,
  type Site,
} from "./job.ts";
import { BESIDE } from "./lines.ts";

/** A line beside a shape, and the shapes that cover all of its part there. A way could only pass through them. */
interface SideLine extends Line {
  axis: Axis;
  covers: Silhouette[];
}

/** Finds the obstacles of an edge between two shapes. What all edges need is computed only once. */
export function obstaclesAmong(
  sites: readonly Site[],
): (own: readonly Silhouette[]) => Obstacle[] {
  const all = sites.map((site) => ({
    ...site,
    lines: linesBeside(site, sites),
  }));
  return (own) => {
    const obstacles = all.filter(({ silhouette }) =>
      isInTheWay(silhouette, own),
    );
    const shapes = new Set(obstacles.map(({ silhouette }) => silhouette));
    const isFree = ({ covers }: SideLine) =>
      !covers.some((cover) => shapes.has(cover));
    return obstacles.map(({ box, lines }) => {
      const free = lines.filter(isFree);
      const along = (axis: Axis) => free.filter((line) => line.axis === axis);
      return { box, beside: [along(0), along(1)] };
    });
  };
}

/** The usual lines beside a shape, and the ones in the middle of narrower gaps to other shapes. */
function linesBeside({ box }: Site, sites: readonly Site[]): SideLine[] {
  return ([0, 1] as const).flatMap((axis) => {
    const across = otherAxis(axis);
    const [from, to] = rangeOf(box, axis);
    const [first, last] = rangeOf(box, across);
    const facing = sites
      .map((site) => ({ ends: rangeOf(site.box, across), site }))
      .filter(({ ends }) => ends[0] < last && ends[1] > first)
      .map(({ site }) => rangeOf(site.box, axis));
    const isGap = (gap: number) => gap > 0.5 && gap < 2 * BESIDE;
    const gaps = facing.map(([, end]) => from - end).filter(isGap);
    const places = [
      from - BESIDE,
      to + BESIDE,
      ...gaps.map((gap) => from - gap / 2),
    ];
    return places.map((at) => ({
      axis,
      at,
      blocked: blockedAt(at, axis, sites),
      covers: sites
        .filter((other) => {
          const [low, high] = rangeOf(other.box, axis);
          const [start, end] = rangeOf(other.box, across);
          return (
            low < at &&
            high > at &&
            start < first - BESIDE &&
            end > last + BESIDE
          );
        })
        .map(({ silhouette }) => silhouette),
    }));
  });
}

/** How much of the whole line at this position lies in shapes. */
function blockedAt(at: number, axis: Axis, sites: readonly Site[]): number {
  let sum = 0;
  for (const { box } of sites) {
    const [low, high] = rangeOf(box, axis);
    const [start, end] = rangeOf(box, otherAxis(axis));
    if (low < at && high > at) sum += end - start;
  }
  return sum;
}
