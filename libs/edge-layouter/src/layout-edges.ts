import { attachTo, connect, type Attachment } from "./attach.ts";
import {
  checkInput,
  checkOptions,
  elementOf,
  type CheckedInput,
} from "./input.ts";
import { algorithmOf } from "./registry.ts";
import type {
  Algorithm,
  LayoutEdge,
  LayoutInput,
  LayoutOptions,
  Point,
  RouteContext,
  RoutedEdge,
  Routes,
} from "./types.ts";

const DEFAULT_GAP = 12;

/** To 0.01, so results are the same on every machine; adding 0 turns -0 into 0. */
const round = (value: number) => Math.round(value * 100) / 100 + 0;
const roundPoint = ([x, y]: Point): Point => [round(x), round(y)];

/**
 * Lays out all edges and returns their routes. Placed ends are ignored. The input is not changed. Throws a
 * `LayoutInputError` that names the element if the input is invalid.
 */
export function layoutEdges(
  input: LayoutInput,
  options: LayoutOptions,
): Routes {
  const checked = checkInput(input);
  return routesOf(input.edges, checked, options, () => false);
}

/**
 * Re-routes the edges of the given shapes, for example after these have moved, and returns only their routes.
 * Placed ends stay at their place on the outline; their edges take no part in the spreading of parallel edges.
 */
export function rerouteEdges(
  input: LayoutInput,
  shapeIds: readonly string[],
  options: LayoutOptions,
): Routes {
  const checked = checkInput(input);
  const ids = new Set(shapeIds);
  for (const id of ids) elementOf("Shape", id, checked.shapes);
  const edges = input.edges.filter(
    ({ source, target }) => ids.has(source) || ids.has(target),
  );
  return routesOf(edges, checked, options, hasPlacedEnd);
}

/**
 * The route of one edge with the same bend points, and with its ends fitted to its shapes again. An automatic
 * end aims at the nearest bend point.
 */
export function attachEnds(input: LayoutInput, edgeId: string): Point[] {
  const checked = checkInput(input);
  const edge = elementOf("Edge", edgeId, checked.edges);
  const { source, target } = attachmentsOf(edge, checked);
  const [firstBend, ...otherBends] = (edge.points ?? []).slice(1, -1);
  if (!firstBend) return connect(source, target).map(roundPoint);
  const bends = [firstBend, ...otherBends] as const;
  const { start, end } = attachTo(bends, source, target);
  return [roundPoint(start), ...copy(bends), roundPoint(end)];
}

/** `isConnected` tells which edges have a default route because of their placed ends. */
function routesOf(
  edges: readonly LayoutEdge[],
  checked: CheckedInput,
  options: LayoutOptions,
  isConnected: (edge: LayoutEdge) => boolean,
): Routes {
  const algorithm = algorithmOf(options.algorithm);
  checkOptions(options, checked.edges);
  const kept = new Set(options.keep);
  const changing = edges.filter(({ id }) => !kept.has(id));
  const changingIds = new Set(changing.map(({ id }) => id));
  const computed = computeRoutes(algorithm, {
    shapes: checked.shapes,
    edges: changing.filter((edge) => !isConnected(edge)),
    fixed: [...checked.edges.values()]
      .filter(hasRoute)
      .filter(({ id }) => !changingIds.has(id)),
    connected: changing.filter(isConnected).map((edge) => {
      const { source, target } = attachmentsOf(edge, checked);
      return { ...edge, points: connect(source, target).map(roundPoint) };
    }),
    parallelGap: options.parallelGap ?? DEFAULT_GAP,
  });
  return Object.fromEntries(
    edges.map(({ id, points = [] }) => [id, computed.get(id) ?? copy(points)]),
  );
}

const hasRoute = (edge: LayoutEdge): edge is RoutedEdge =>
  (edge.points?.length ?? 0) >= 2;

const hasPlacedEnd = ({ placed }: LayoutEdge) =>
  (placed?.source ?? placed?.target) !== undefined;

function attachmentsOf(
  { source, target, placed }: LayoutEdge,
  { shapes }: CheckedInput,
): { source: Attachment; target: Attachment } {
  return {
    source: {
      shape: elementOf("Shape", source, shapes),
      placed: placed?.source,
    },
    target: {
      shape: elementOf("Shape", target, shapes),
      placed: placed?.target,
    },
  };
}

function copy(points: readonly Point[]): Point[] {
  return points.map(([x, y]) => [x, y]);
}

/** The routes of all edges that change. */
function computeRoutes(
  algorithm: Algorithm,
  context: RouteContext,
): Map<string, Point[]> {
  const routes = new Map(Object.entries(algorithm.route(context)));
  const required = context.edges.map(({ id }): [string, Point[]] => {
    const route = routes.get(id);
    if (!route)
      throw new Error(
        `Algorithm "${algorithm.id}" returned no route for edge "${id}"`,
      );
    return [id, route.map(roundPoint)];
  });
  const optional = context.connected.map(
    ({ id, points }): [string, Point[]] => [
      id,
      routes.get(id)?.map(roundPoint) ?? copy(points),
    ],
  );
  return new Map([...required, ...optional]);
}
