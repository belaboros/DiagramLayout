// Right-angled routes around the shapes (spec 0008, ADR-1014). Each edge takes the cheapest way over a grid of
// lines beside and between the shapes; then stretches that run side by side move apart.
import { boxAround } from "../box.ts";
import { isInside } from "../overlap.ts";
import { pointOfEnd } from "../placed-end.ts";
import { silhouetteOf } from "../silhouette.ts";
import type {
  Algorithm,
  LayoutEdge,
  LayoutShape,
  PlacedEnd,
  Point,
  RouteContext,
  Routes,
} from "../types.ts";
import { fitEnd } from "./ends.ts";
import { groupByPair, withoutNeedless, type Job, type Site } from "./job.ts";
import { obstaclesAmong } from "./obstacle.ts";
import { withNarrowParts } from "./narrow.ts";
import {
  anyLoop,
  countOwnCrossed,
  isTight,
  isVisible,
  loopsOf,
} from "./loops.ts";
import { findRoutes } from "./routes.ts";

/** Room for ways around all shapes. */
const MARGIN = 60;

export const orthogonal: Algorithm = {
  id: "orthogonal",
  name: "Orthogonal",
  rightAngled: true,
  route,
};

function route(context: RouteContext): Routes {
  const { shapes, edges, connected, fixed, parallelGap } = context;
  const sites = new Map([...shapes].map(([id, shape]) => [id, siteOf(shape)]));
  const obstaclesOf = obstaclesAmong([...sites.values()]);
  const jobs = [
    ...edges.map((edge) => ({ ...edge, placed: undefined })),
    ...connected,
  ]
    .flatMap((edge) => jobFor(edge, sites, obstaclesOf) ?? [])
    .toSorted(byLength);
  const { loops, others } = splitLoops(jobs, parallelGap);
  const staying = [...fixed.map(({ points }) => points), ...loops.values()];
  const everywhere = boxAround(
    [...sites.values()].map(({ silhouette }) => silhouette),
    MARGIN,
  );
  const area = { everywhere, gap: parallelGap };
  const routed = findRoutes(
    withNarrowParts(others, fixed, area),
    staying,
    area,
  );
  return Object.fromEntries([
    ...[...loops].map(
      ([job, points]) => [job.edge.id, orBetter(job, points)] as const,
    ),
    ...routed.map(
      ({ job, points }) =>
        [job.edge.id, finish(job, points, parallelGap)] as const,
    ),
  ]);
}

function siteOf(shape: LayoutShape): Site {
  const silhouette = silhouetteOf(shape);
  return { shape, silhouette, box: boxAround([silhouette]) };
}

function jobFor(
  edge: LayoutEdge,
  sites: ReadonlyMap<string, Site>,
  obstaclesOf: ReturnType<typeof obstaclesAmong>,
): Job | undefined {
  const endOf = (id: string, placed: PlacedEnd | undefined) => {
    const site = sites.get(id);
    if (!site) return undefined;
    const point = placed && {
      ...placed,
      point: pointOfEnd(placed, site.shape),
    };
    return { ...site, placed: point };
  };
  const source = endOf(edge.source, edge.placed?.source);
  const target = endOf(edge.target, edge.placed?.target);
  if (!source || !target) return undefined; // The input check has found every shape.
  const own = [source.silhouette, target.silhouette] as const;
  const outer = [
    { inner: own[0], around: target },
    { inner: own[1], around: source },
  ].find(({ inner, around }) => isInside(inner, around.silhouette))?.around;
  const obstacles = obstaclesOf(own);
  return { edge, source, target, outer, narrow: undefined, obstacles };
}

/** Short edges first, because long ones have more ways to choose from. */
function byLength(a: Job, b: Job): number {
  const lengthOf = ({ source, target }: Job) =>
    Math.abs(source.silhouette.centre[0] - target.silhouette.centre[0]) +
    Math.abs(source.silhouette.centre[1] - target.silhouette.centre[1]);
  return lengthOf(a) - lengthOf(b) || (a.edge.id < b.edge.id ? -1 : 1);
}

/** The loops, which don't depend on other edges, and the edges that need a way. */
function splitLoops(jobs: readonly Job[], gap: number) {
  const others = jobs.filter((job) => !isLoop(job));
  const groups = groupByPair(jobs.filter(isLoop), ({ edge }) => edge);
  const loops = new Map<Job, Point[]>();
  for (const group of groups.values())
    for (const [i, points] of loopsOf(group, gap).entries()) {
      const job = group[i];
      if (job) loops.set(job, points);
    }
  return { loops, others };
}

const isLoop = ({ edge, source, target, outer }: Job) =>
  edge.source === edge.target ||
  (outer !== undefined && isTight(outer === target ? source : target, outer));

/** The final route. Where a way runs through its own shapes, because these overlap in an odd way, a loop is better. */
function finish(job: Job, points: readonly Point[], gap: number): Point[] {
  const fitted = fit(job, points);
  const crossed = isVisible(fitted) ? countOwnCrossed(fitted, job) : Infinity;
  if (crossed === 0) return fitted;
  const [loop = fitted] = loopsOf([job], gap);
  return countOwnCrossed(loop, job) < crossed
    ? orBetter(job, loop)
    : orBetter(job, fitted);
}

/** The loop, or another one if it runs through its own shapes and the other one doesn't. */
const orBetter = (job: Job, loop: Point[]): Point[] =>
  countOwnCrossed(loop, job) === 0 ? loop : (anyLoop(job) ?? loop);

function fit({ source, target }: Job, points: readonly Point[]): Point[] {
  const [first, second] = points;
  const [last, beforeLast] = [points.at(-1), points.at(-2)];
  if (!first || !second || !last || !beforeLast) return [...points];
  return withoutNeedless([
    fitEnd(source, first, second),
    ...points.slice(1, -1),
    fitEnd(target, last, beforeLast),
  ]);
}
