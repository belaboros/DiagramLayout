// The search for the way of one edge: near its shapes, then everywhere, and at last through other shapes.
import { boxAround, type Box } from "../box.ts";
import type { Point } from "../types.ts";
import { gatesOf, opposite } from "./ends.ts";
import { findWay, type Found, type Gate } from "./find-way.ts";
import type { Job, Stretch } from "./job.ts";
import {
  gridFor,
  OWN_COST,
  SHAPE_COST,
  type Extent,
  type Grid,
} from "./lines.ts";

/** How far around its two shapes an edge is looked for first. */
const NEAR = 60;
/** How far around them for a way through other shapes. */
const FURTHER = 180;
/** Lines in each direction near the shapes; only large diagrams have more. */
const MANY = 30;
/** The same for the first round, whose routes only have to show the later ones where edges run. */
const DRAFT_LINES = 15;
/** Lines in each direction for a first look everywhere, because all of them take long. */
const SOME_LINES = 40;
/** Lines in each direction for a second look everywhere. */
const MOST_LINES = 90;
/** Lines in each direction where every way crosses a shape; more hardly help. */
const FEW_LINES = 16;
/** There, costs are high, and a little more or less doesn't matter. */
const THROUGH_INEXACT = 20;

type Search = (
  known: readonly Stretch[],
  isDraft: boolean,
) => Point[] | undefined;

/**
 * Looks near the two shapes first, then everywhere, and at last for a way through few shapes on a coarser grid.
 * Only a way near the shapes is searched again in later rounds: the others take long, and hardly get better.
 */
export function searchFor(job: Job, everywhere: Box): Search {
  const own = [job.source.silhouette, job.target.silhouette];
  const near = job.outer?.box ?? boxAround(own, NEAR);
  const around = job.outer?.box ?? boxAround(own, FURTHER);
  const turned = { ...job, source: job.target, target: job.source };
  const isOpen = (result: Found) => !result.points && result.isOpen;
  const findFurther = (
    known: readonly Stretch[],
    canLeave: boolean,
  ): Point[] => {
    const wide = { view: everywhere, limit: SHAPE_COST };
    const extents: Extent[] = [
      ...(canLeave
        ? [
            { ...wide, most: SOME_LINES },
            { ...wide, most: MOST_LINES },
          ]
        : []),
      { view: around, limit: OWN_COST, most: FEW_LINES },
    ];
    for (const extent of extents) {
      const inexact = extent.limit > SHAPE_COST ? THROUGH_INEXACT : 1;
      const { points } = search(job, gridFor(job, known, extent), inexact);
      if (points) return points;
    }
    return [];
  };
  let further: Point[] | undefined;
  return (known, isDraft) => {
    if (!further) {
      const grid = gridFor(job, known, {
        view: near,
        limit: SHAPE_COST,
        most: MANY,
        ...(isDraft && { else: DRAFT_LINES }),
      });
      const result = search(job, grid);
      if (result.points) return result.points;
      // Both shapes have to be reachable from outside. A search that fails tells that for its start.
      const canLeave =
        !job.outer && isOpen(result) && isOpen(search(turned, grid));
      further = findFurther(known, canLeave);
    }
    return further.length > 0
      ? further.map(([x, y]): Point => [x, y])
      : undefined;
  };
}

function search(job: Job, grid: Grid, inexact = 1): Found {
  const { source, target, outer } = job;
  return findWay(grid, {
    starts: gatesOf(grid, job, source),
    targets: gatesOf(grid, job, target).map(arriving),
    aim: outer === target ? undefined : target.box,
    inexact,
  });
}

/** A way reaches a shape in the opposite direction to the one in which it would leave. */
const arriving = (gate: Gate): Gate => ({
  ...gate,
  direction: opposite(gate.direction),
});
