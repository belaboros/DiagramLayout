// What center-to-center improved may change about the routes of center-to-center (spec 0002, FR-2 and AC-4).
import type { LayoutEdge, LayoutInput, Routes } from "../src/index.ts";
import { crossedEdges } from "./crossed-edges.ts";
import { crossedShapes } from "./crossed-shapes.ts";

/** Between these depths, sampled outlines and rounded routes can't tell crossing from touching. */
const [UNSURE, SURE] = [0.001, 0.05];

/** The edges between the same two shapes, in either direction. */
function groupsOf(edges: readonly LayoutEdge[]): LayoutEdge[][] {
  const groups = new Map<string, LayoutEdge[]>();
  for (const edge of edges) {
    const { source, target } = edge;
    const ends = source < target ? [source, target] : [target, source];
    const key = JSON.stringify(ends);
    groups.set(key, [...(groups.get(key) ?? []), edge]);
  }
  return [...groups.values()];
}

const isMoved = (group: LayoutEdge[], before: Routes, after: Routes) =>
  group.some(
    ({ id }) => JSON.stringify(before[id]) !== JSON.stringify(after[id]),
  );

/** How many shapes the edges of a group cross together. */
const countShapes = (
  shapes: LayoutInput["shapes"],
  group: LayoutEdge[],
  routes: Routes,
  depth: number,
) =>
  group.flatMap((edge) =>
    crossedShapes(shapes, edge, routes[edge.id] ?? [], depth),
  ).length;

/** The problems, as text that names the edges. */
export function brokenImprovements(
  { shapes, edges }: LayoutInput,
  before: Routes,
  after: Routes,
): string[] {
  const problemOf = (group: LayoutEdge[]) => {
    if (!isMoved(group, before, after)) return undefined;
    const crossed = (routes: Routes, depth: number) =>
      countShapes(shapes, group, routes, depth);
    const [from, to] = [crossed(before, SURE), crossed(after, SURE)];
    const isUnsure =
      from !== crossed(before, UNSURE) || to !== crossed(after, UNSURE);
    if (isUnsure || to <= from) return undefined;
    return `moved from ${String(from)} to ${String(to)} crossed shapes`;
  };
  return groupsOf(edges).flatMap((group) => {
    const problem = problemOf(group);
    const ids = group.map(({ id }) => id).join(", ");
    return problem === undefined ? [] : [`${ids}: ${problem}`];
  });
}

/**
 * The moved groups that would cross no more shapes and edges on their starting routes (FR-2), as text. Crossings that
 * aren't sure count in favour of the move.
 */
export function needlessMoves(
  { shapes, edges }: LayoutInput,
  before: Routes,
  after: Routes,
): string[] {
  return groupsOf(edges).flatMap((group) => {
    if (!isMoved(group, before, after)) return [];
    const ids = group.map(({ id }) => id);
    const starting = ids.map((id) => [id, before[id] ?? []] as const);
    const returned = { ...after, ...Object.fromEntries(starting) };
    const countEdges = (routes: Routes, depth: number) =>
      crossedEdges(edges, routes, depth).filter((pair) =>
        pair.split(" x ").some((id) => ids.includes(id)),
      ).length;
    const isNeeded =
      countShapes(shapes, group, returned, UNSURE) >
        countShapes(shapes, group, after, SURE) ||
      countEdges(returned, UNSURE) > countEdges(after, SURE);
    return isNeeded ? [] : [`${ids.join(", ")}: moved without need`];
  });
}
