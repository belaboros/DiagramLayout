// Two shapes that face each other with only a small part of their sides leave little room there for several edges.
// These may have more room if they bend.
import type { Point, RoutedEdge } from "../types.ts";
import {
  groupByPair,
  otherAxis,
  pairOf,
  rangeOf,
  stretchesOf,
  type Axis,
  type Job,
  type Site,
  type Stretch,
} from "./job.ts";
import { findRoutes, type Area } from "./routes.ts";

/** Bends have to bring at least this much more distance. */
const WORTH = 0.5;

/** The same jobs; those of edges that are further apart if they bend have a `narrow` part. */
export function withNarrowParts(
  jobs: readonly Job[],
  fixed: readonly RoutedEdge[],
  area: Area,
): Job[] {
  const pairs = groupByPair(jobs, ({ edge }) => edge);
  const staying = groupByPair(fixed, (edge) => edge);
  const barriers = new Map<string, Stretch | undefined>();
  for (const [pair, some] of pairs) {
    const others = (staying.get(pair) ?? []).map(({ points }) => points);
    barriers.set(pair, bestBarrier(some, others, area));
  }
  return jobs.map((job) => ({
    ...job,
    narrow: barriers.get(pairOf(job.edge)),
  }));
}

/** Tries the edges between two shapes on their own: straight, and bent in one or the other way. */
function bestBarrier(
  jobs: readonly Job[],
  staying: readonly (readonly Point[])[],
  area: Area,
): Stretch | undefined {
  const part = narrowPart(jobs, jobs.length + staying.length, area.gap);
  if (!part) return undefined;
  const distanceWith = (narrow: Stretch | undefined) => {
    const some = jobs.map((job) => ({ ...job, narrow }));
    const routed = findRoutes(some, staying, area);
    return closest([...staying, ...routed.map(({ points }) => points)]);
  };
  // Then only ways around both shapes are free.
  const sides = jobs
    .slice(0, 1)
    .flatMap(({ source, target }) => [source, target])
    .flatMap(({ box }) => rangeOf(box, otherAxis(part.axis)));
  const wider = { ...part, from: Math.min(...sides), to: Math.max(...sides) };
  let best: Stretch | undefined;
  let most = distanceWith(undefined);
  for (const barrier of [part, wider]) {
    if (most >= area.gap - WORTH) break;
    const distance = distanceWith(barrier);
    if (distance > most + WORTH) [best, most] = [barrier, distance];
  }
  return best;
}

/** Across the part that the sides of both shapes share, if it is too small for so many edges. */
function narrowPart(
  jobs: readonly Job[],
  count: number,
  gap: number,
): Stretch | undefined {
  const [job] = jobs;
  if (!job || count < 2) return undefined;
  const { source, target } = job;
  const part = sharedPart(0, source, target) ?? sharedPart(1, source, target);
  if (!part || part.to - part.from >= count * gap) return undefined;
  // Beside a side that is hardly longer, bends would give no more room.
  const isLonger = ({ box }: Site) => {
    const [from, to] = rangeOf(box, otherAxis(part.axis));
    return to - from >= part.to - part.from + gap;
  };
  return isLonger(source) && isLonger(target) ? part : undefined;
}

/** The smallest distance between stretches of different routes that run side by side. */
function closest(routes: readonly (readonly Point[])[]): number {
  const all = routes.map((points) => stretchesOf(points));
  let least = Infinity;
  for (const [i, some] of all.entries())
    for (const one of some)
      for (const other of all.slice(i + 1).flat())
        if (
          one.axis === other.axis &&
          Math.min(one.to, other.to) > Math.max(one.from, other.from)
        )
          least = Math.min(least, Math.abs(one.at - other.at));
  return least;
}

/** The part that both shapes have beside the gap between them, as a stretch in the middle of that gap. */
function sharedPart(axis: Axis, a: Site, b: Site): Stretch | undefined {
  const overlapAlong = (one: Axis) => {
    const [first, second] = [rangeOf(a.box, one), rangeOf(b.box, one)];
    return {
      from: Math.max(first[0], second[0]),
      to: Math.min(first[1], second[1]),
    };
  };
  const [across, along] = [overlapAlong(axis), overlapAlong(otherAxis(axis))];
  const isApart = across.from > across.to;
  if (!isApart || along.from >= along.to) return undefined;
  return { axis, at: (across.from + across.to) / 2, ...along };
}
