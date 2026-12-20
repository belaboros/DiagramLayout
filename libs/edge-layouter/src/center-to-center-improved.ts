// Center-to-center, but edges that cross other shapes or each other move their ends along the outlines to where
// they cross the fewest (spec 0002). It is a search over evenly spaced places, one group of parallel edges after
// the other: first for groups that cross shapes, then again for those that cross other edges.
import { routesOfGroups } from "./center-to-center.ts";
import {
  countCrossedRoutes,
  countNearEnds,
  knownRoutes,
  type KnownRoutes,
  type Surroundings,
} from "./known-routes.ts";
import { countCrossed, countTooClose } from "./obstacles.ts";
import type { Placement } from "./places.ts";
import {
  betterValues,
  distanceFrom,
  valuesOf,
  type Measure,
} from "./preference.ts";
import {
  searchedShapes,
  searchFor,
  startingGroups,
  type Search,
} from "./search.ts";
import type { Algorithm, RouteContext, Routes } from "./types.ts";

/** More rounds hardly change anything, but take time. */
const ROUNDS = 2;
/** Ends closer together than this cover each other's arrowheads. */
const TOUCHING_ENDS = 4;
/** Wanted distance between the ends of different edges on one shape. */
const END_DISTANCE = 12;

export const centerToCenterImproved = improving(ROUNDS);

/** The algorithm with this many rounds against crossings between edges; with 0, ends only move to avoid shapes. */
export function improving(rounds: number): Algorithm {
  return {
    id: "center-to-center-improved",
    name: "Center-to-center improved",
    route: (context) => route(context, rounds),
  };
}

/** The places that cross the fewest shapes, at most as many as the starting route. */
interface Candidates {
  crossed: number;
  places: Placement[];
}

/** A search and where its group runs at present. */
interface Moving extends Search {
  /** How many shapes the starting route crosses. */
  crossed: number;
  candidates: () => Candidates;
  present: Placement;
  isMoved: boolean;
}

function route(context: RouteContext, rounds: number): Routes {
  const shapes = searchedShapes(context.shapes);
  const groups = startingGroups(context);
  const movable = groups.flatMap((group): Moving[] => {
    const search = searchFor(group, shapes, context.parallelGap);
    if (!search) return [];
    const { starting, obstacles } = search;
    const crossed = countCrossed(starting, obstacles, Infinity);
    const present = { lines: starting, isSqueezed: false };
    const candidates = once(() => candidatesOf(search, crossed));
    return [{ ...search, crossed, candidates, present, isMoved: false }];
  });
  const blocked = movable.filter(({ crossed }) => crossed > 0);
  // Routes that stay are known from the start; the others become known one after the other.
  const known = knownRoutes();
  for (const edge of context.fixed)
    known.set(edge, [edge.source, edge.target], [edge.points]);
  const waiting = new Set(blocked.map(({ group }) => group));
  for (const group of groups)
    if (!waiting.has(group)) known.set(group, group.ends, group.lanes);
  for (const moving of blocked) {
    avoidShapes(moving, known);
    known.set(moving.group, moving.group.ends, moving.present.lines);
  }
  for (let round = 0; round < rounds; round++)
    if (!avoidEdges(movable, known)) break;
  returnToStart(movable, known);
  const moved = new Map(
    movable.map(({ group, present }) => [group, present.lines]),
  );
  return routesOfGroups(
    groups.map((group) => ({
      ...group,
      lanes: moved.get(group) ?? group.lanes,
    })),
  );
}

/** Which shapes a line crosses doesn't depend on other edges, so every round chooses among the same places. */
function candidatesOf(
  { points: [starts, targets], placeThrough, obstacles }: Search,
  most: number,
): Candidates {
  let crossed = most;
  let places: Placement[] = [];
  for (const from of starts)
    for (const to of targets) {
      const place = placeThrough(from, to);
      if (!place) continue;
      const count = countCrossed(place.lines, obstacles, crossed);
      if (count > crossed) continue;
      if (count < crossed) places = [];
      crossed = count;
      places.push(place);
    }
  return { crossed, places };
}

function once<T extends object>(compute: () => T): () => T {
  let result: T | undefined;
  return () => (result ??= compute());
}

/** Moves a group to the best place that crosses fewer shapes, if there is one. */
function avoidShapes(moving: Moving, known: KnownRoutes): void {
  const { group, box, crossed, candidates } = moving;
  if (candidates().crossed === crossed) return;
  const { edges, touching, close, near, distance } = measuresOf(
    moving,
    known.around(group, group.ends, box),
  );
  moveTo(moving, bestPlace(moving, [touching, close, near, edges, distance]));
}

/** One round: each group that crosses another edge or has moved looks for a better place. Returns whether one moved. */
function avoidEdges(groups: readonly Moving[], known: KnownRoutes): boolean {
  let hasMoved = false;
  for (const moving of groups) {
    const { group, box } = moving;
    const around = known.around(group, group.ends, box);
    const place = placeAmong(moving, around);
    if (!place) continue;
    moveTo(moving, place);
    known.set(group, group.ends, place.lines);
    hasMoved = true;
  }
  return hasMoved;
}

/** A place with fewer crossings or, for a group that has moved already, with as few but better ends. */
function placeAmong(
  moving: Moving,
  around: Surroundings,
): Placement | undefined {
  const { present, isMoved } = moving;
  const { edges, touching, close, near, distance } = measuresOf(moving, around);
  const crossed = edges(present, Infinity);
  if (crossed === 0 && !isMoved) return undefined;
  const measures = [edges, touching, close, near, distance];
  if (!isMoved) return bestPlace(moving, measures, [crossed - 1]);
  const start = startIfAsGood(moving, around);
  if (start) return start;
  return bestPlace(moving, measures, [
    ...valuesOf(present, [edges, touching, close]),
    near(present, Infinity) - 1,
  ]);
}

/**
 * Returns every moved group that no longer needs its place to its starting route (FR-2). A return can make another
 * one possible, so it goes on until there is none. It ends, because no group moves away again.
 */
function returnToStart(groups: readonly Moving[], known: KnownRoutes): void {
  let hasReturned = true;
  while (hasReturned) {
    hasReturned = false;
    for (const moving of groups) {
      if (!moving.isMoved) continue;
      const { group, box } = moving;
      const start = startIfAsGood(moving, known.around(group, group.ends, box));
      if (!start) continue;
      moveTo(moving, start);
      known.set(group, group.ends, start.lines);
      hasReturned = true;
    }
  }
}

/** The starting route if it crosses no more shapes and edges than the present one: others may have made room. */
function startIfAsGood(
  { starting, crossed, candidates, present }: Moving,
  { routes }: Surroundings,
): Placement | undefined {
  if (candidates().crossed < crossed) return undefined;
  const most = countCrossedRoutes(present.lines, routes, Infinity);
  return countCrossedRoutes(starting, routes, most) <= most
    ? { lines: starting, isSqueezed: false }
    : undefined;
}

function moveTo(moving: Moving, place: Placement | undefined): void {
  if (!place) return;
  moving.present = place;
  moving.isMoved = place.lines !== moving.starting;
}

/** The best of the candidates with better values than these, if there is one. */
function bestPlace(
  { candidates }: Moving,
  measures: readonly Measure[],
  values: number[] = [],
): Placement | undefined {
  let best: Placement | undefined;
  for (const place of candidates().places) {
    const better = betterValues(place, measures, values);
    if (!better) continue;
    best = place;
    values = better;
  }
  return best;
}

/** What counts among the candidates for FR-3 and FR-5. */
function measuresOf(
  { starting, obstacles }: Search,
  { ends, routes }: Surroundings,
): Record<"edges" | "touching" | "close" | "near" | "distance", Measure> {
  return {
    edges: ({ lines }, limit) => countCrossedRoutes(lines, routes, limit),
    touching: (placement) => countNearEnds(placement, ends, TOUCHING_ENDS),
    close: ({ lines }, limit) => countTooClose(lines, obstacles, limit),
    near: (placement) =>
      countNearEnds(placement, ends, END_DISTANCE) +
      (placement.isSqueezed ? placement.lines.length : 0),
    distance: distanceFrom(starting),
  };
}
