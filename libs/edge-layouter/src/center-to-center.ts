// One straight segment on the line between the centres of two shapes, from outline to outline. Parallel edges
// lie side by side. Shapes that contain or overlap each other get a visible route all the same (FR-5).
import { lanesBetween } from "./lanes.ts";
import { silhouetteOf } from "./silhouette.ts";
import type {
  Algorithm,
  LayoutEdge,
  Point,
  RouteContext,
  Routes,
} from "./types.ts";

export const centerToCenter: Algorithm = {
  id: "center-to-center",
  name: "Center-to-center",
  route,
};

/** The edges between the same two shapes, in either direction. */
interface Bundle {
  /** The shape ids in a fixed order, so the sideways direction doesn't depend on an edge's direction. */
  ends: [first: string, second: string];
  edges: LayoutEdge[];
}

function route({ shapes, edges, parallelGap }: RouteContext): Routes {
  const silhouettes = new Map(
    [...shapes].map(([id, shape]) => [id, silhouetteOf(shape)]),
  );
  const routes: [string, Point[]][] = [];
  for (const { ends, edges: parallel } of bundlesOf(edges)) {
    const first = silhouettes.get(ends[0]);
    const second = silhouettes.get(ends[1]);
    if (!first || !second) continue; // The input check has found every shape.
    const spread = { count: parallel.length, gap: parallelGap };
    const lanes = lanesBetween(first, second, spread);
    parallel.forEach(({ id, source }, i) => {
      const lane = lanes[i] ?? [];
      routes.push([id, source === ends[0] ? lane : lane.toReversed()]);
    });
  }
  return Object.fromEntries(routes);
}

const inOrder = (a: string, b: string) => (a < b ? -1 : 1);

function bundlesOf(edges: readonly LayoutEdge[]): Bundle[] {
  const bundles = new Map<string, Bundle>();
  for (const edge of edges.toSorted((a, b) => inOrder(a.id, b.id))) {
    const { source, target } = edge;
    const ends: Bundle["ends"] =
      inOrder(source, target) < 0 ? [source, target] : [target, source];
    const key = JSON.stringify(ends);
    const bundle = bundles.get(key);
    if (bundle) bundle.edges.push(edge);
    else bundles.set(key, { ends, edges: [edge] });
  }
  return [...bundles.values()];
}
