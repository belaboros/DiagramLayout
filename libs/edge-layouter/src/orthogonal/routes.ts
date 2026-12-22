// The routes of all edges together: each one's way, and then the stretches side by side apart.
import type { Box } from "../box.ts";
import type { Point } from "../types.ts";
import { stretchesOf, type Job, type Stretch } from "./job.ts";
import { loopsOf } from "./loops.ts";
import { searchFor } from "./search.ts";
import { spread } from "./spread.ts";

/** Later rounds know the routes of all other edges. */
const ROUNDS = 2;

export interface Area {
  /** The box around all shapes, with room for ways around them. */
  everywhere: Box;
  /** The wanted distance between stretches. */
  gap: number;
}

interface Routed {
  job: Job;
  points: Point[];
}

/** The routes from box to box, among other routes that stay. */
export function findRoutes(
  jobs: readonly Job[],
  staying: readonly (readonly Point[])[],
  area: Area,
): Routed[] {
  const routed = findWays(jobs, staying.flatMap(stretchesOf), area);
  const others = staying.map((points) => ({
    points: points.map(([x, y]): Point => [x, y]),
    job: undefined,
  }));
  spread([...others, ...routed], area.gap);
  return routed;
}

function findWays(
  jobs: readonly Job[],
  known: readonly Stretch[],
  { everywhere, gap }: Area,
): Routed[] {
  const found = new Map<Job, Routed & { stretches: Stretch[] }>();
  const searches = new Map(
    jobs.map((job) => [job, searchFor(job, everywhere)]),
  );
  for (let round = 0; round < ROUNDS; round++)
    for (const [job, search] of searches) {
      const others = [...found.values()].filter((one) => one.job !== job);
      const around = [...known, ...others.flatMap((one) => one.stretches)];
      const points =
        search(around, round + 1 < ROUNDS) ?? loopsOf([job], gap)[0] ?? [];
      found.set(job, { job, points, stretches: stretchesOf(points) });
    }
  return [...found.values()];
}
