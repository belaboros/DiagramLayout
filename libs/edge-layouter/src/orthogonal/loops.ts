// Right-angled loops around the corner of a shape, for an edge from the shape to itself, for shapes that lie on each
// other, and where there is no other way.
import { besides } from "../attach.ts";
import { exitPoint } from "../crossing.ts";
import { LOOP_REACH } from "../lanes.ts";
import { loopAround, type LoopEnd } from "../loop-around.ts";
import { pointOfEnd } from "../placed-end.ts";
import { countCrossed, type Line } from "../obstacles.ts";
import type { Point } from "../types.ts";
import { insetOf } from "./ends.ts";
import { crossesBox, stretchesOf, type Job, type JobEnd } from "./job.ts";

/** Every loop goes from one of the first sides to one of the second ones, as seen from the centre of the shape. */
const CORNERS = [
  { down: -1, across: 1 },
  { down: 1, across: 1 },
  { down: 1, across: -1 },
  { down: -1, across: -1 },
] as const;
type Corner = (typeof CORNERS)[number] & {
  /** The loop goes the other way round, so with two shapes its ends are on other sides. */
  isTurned: boolean;
};
const LOOPS = [false, true].flatMap((isTurned) =>
  CORNERS.map((corner): Corner => ({ ...corner, isTurned })),
);
/** Loops are smaller where the usual ones would run through other shapes. */
const SCALES = [1, 0.5, 0.25];
/** How much of a cut corner, from its end, the first loop leaves free, so that the ends of loops keep their order. */
const FREE_PART = { arc: 0.3, line: 0.5 };

const OWN_WEIGHT = 1000;

/** Loops for edges between the same shapes, which lie around each other. They cross as few shapes as possible. */
export function loopsOf(jobs: readonly Job[], gap: number): Point[][] {
  const [first] = jobs;
  if (!first) return [];
  let best: Point[][] = [];
  let least = Infinity;
  for (const scale of SCALES)
    for (const corner of LOOPS) {
      const loops = jobs.map((job, index) => {
        const reach = scale * (LOOP_REACH + index * gap);
        return loopOf(job, corner, { index, count: jobs.length, gap, reach });
      });
      const crossed = loops
        .map((loop, i) => countAllCrossed(loop, jobs[i] ?? first))
        .reduce((sum, count) => sum + count, 0);
      if (crossed < least) [best, least] = [loops, crossed];
    }
  return best;
}

interface Nesting {
  index: number;
  count: number;
  gap: number;
  reach: number;
}

function loopOf(
  { source, target }: Job,
  corner: Corner,
  nesting: Nesting,
): Point[] {
  const placed = source.placed ?? target.placed;
  const from = placed
    ? endBeside(source, placed)
    : endAt(source, { ...corner, isVertical: !corner.isTurned }, nesting);
  const to = placed
    ? endBeside(target, placed)
    : endAt(target, { ...corner, isVertical: corner.isTurned }, nesting);
  const shapes = [source.silhouette, target.silhouette] as const;
  return loopAround([...shapes], from, to, nesting.reach);
}

/** The placed end, or an automatic one beside the placed one of the other shape. */
function endBeside(
  { shape, placed }: JobEnd,
  other: NonNullable<JobEnd["placed"]>,
): LoopEnd {
  if (placed) return placed;
  const isAcross = other.side === "top" || other.side === "bottom";
  // On a side without length, both ends would be the same.
  const isFlat = (isAcross ? shape.w : shape.h) === 0;
  const next = { side: isAcross ? "right" : "bottom", at: 0.5 } as const;
  const end = isFlat ? next : besides(other);
  return { point: pointOfEnd(end, shape), side: end.side };
}

/** An end near the corner, on its horizontal side or on its vertical one. */
function endAt(
  { silhouette }: JobEnd,
  { down, across, isVertical }: Corner & { isVertical: boolean },
  { index, count, gap }: Nesting,
): LoopEnd {
  const { halfW, halfH, rx, ry, cut } = silhouette;
  const [half, cutSize] = isVertical ? [halfW, rx] : [halfH, ry];
  const free = Math.max(2 * insetOf(2 * half), cutSize * FREE_PART[cut]);
  const step = Math.min(gap, (2 * half - free) / count);
  const along = half - free - index * step;
  if (isVertical) {
    const point = exitPoint(silhouette, [across * along, 0], [0, down]);
    return { point, side: down < 0 ? "top" : "bottom" };
  }
  const point = exitPoint(silhouette, [0, down * along], [across, 0]);
  return { point, side: across < 0 ? "left" : "right" };
}

const SIDES = ["top", "right", "bottom", "left"] as const;
/** Places on a side, the middle first. */
const PLACES = [0.5, 0.25, 0.75, 0.1, 0.9];

/** The first loop between any two sides that runs through neither shape, for outlines that overlap in odd ways. */
export function anyLoop(job: Job): Point[] | undefined {
  const { source, target } = job;
  const starts = placesOf(source);
  const ends = placesOf(target);
  for (const from of starts)
    for (const to of ends) {
      const loop = loopAround([source.silhouette, target.silhouette], from, to);
      if (isVisible(loop) && countOwnCrossed(loop, job) === 0) return loop;
    }
  return undefined;
}

const placesOf = ({ shape, placed }: JobEnd): LoopEnd[] =>
  placed
    ? [placed]
    : PLACES.flatMap((at) =>
        SIDES.map((side) => ({ side, point: pointOfEnd({ side, at }, shape) })),
      );

export const isVisible = (points: readonly Point[]) =>
  points.some(([x, y]) => x !== points[0]?.[0] || y !== points[0][1]);

/** The shapes in the way that a route crosses. Running through its own ones counts most. */
function countAllCrossed(points: readonly Point[], job: Job): number {
  const stretches = stretchesOf(points);
  const others = job.obstacles.filter(({ box }) =>
    stretches.some((stretch) => crossesBox(stretch, box)),
  );
  return others.length + OWN_WEIGHT * countOwnCrossed(points, job);
}

/** How often the stretches of a route run through its own shapes, but not inside the one around the other. */
export function countOwnCrossed(
  points: readonly Point[],
  { edge, source, target, outer }: Job,
): number {
  const own = edge.source === edge.target ? [source] : [source, target];
  const shapes = own.filter((end) => end !== outer || own.length === 1);
  const lines = points
    .slice(1)
    .map((point, i): Line => [points[i] ?? point, point]);
  const silhouettes = shapes.map(({ silhouette }) => silhouette);
  return countCrossed(lines, silhouettes, Infinity);
}

/** Whether a shape is around another one with hardly any room between them, so that only a loop is visible. */
export function isTight(inner: JobEnd, outer: JobEnd): boolean {
  const [a, b] = [inner.box, outer.box];
  const room = Math.max(
    a.left - b.left,
    a.top - b.top,
    b.right - a.right,
    b.bottom - a.bottom,
  );
  return room < LOOP_REACH;
}
