// One straight segment on the line between the centres of two shapes, from outline to outline. Parallel edges
// lie side by side. Shapes that contain or overlap each other get a visible route all the same (FR-5).
import { bundlesOf, type Bundle } from "./bundles.ts";
import { lanesBetween, type Lanes } from "./lanes.ts";
import { silhouetteOf } from "./silhouette.ts";
import type { Algorithm, Point, RouteContext, Routes } from "./types.ts";

export const centerToCenter: Algorithm = {
  id: "center-to-center",
  name: "Center-to-center",
  route: (context) => routesOfGroups(centredGroups(context)),
};

/** Parallel edges and their routes, each from the first of the two shapes to the second. */
export interface Group extends Bundle {
  lanes: Lanes;
}

export function centredGroups({
  shapes,
  edges,
  parallelGap,
}: Pick<RouteContext, "shapes" | "edges" | "parallelGap">): Group[] {
  const silhouettes = new Map(
    [...shapes].map(([id, shape]) => [id, silhouetteOf(shape)]),
  );
  return bundlesOf(edges).flatMap((bundle): Group[] => {
    const first = silhouettes.get(bundle.ends[0]);
    const second = silhouettes.get(bundle.ends[1]);
    if (!first || !second) return []; // The input check has found every shape.
    const spread = { count: bundle.edges.length, gap: parallelGap };
    return [{ ...bundle, lanes: lanesBetween(first, second, spread) }];
  });
}

/** The routes of all edges, each in the direction of the edge. */
export function routesOfGroups(groups: readonly Group[]): Routes {
  const routes = groups.flatMap(({ ends, edges, lanes }) =>
    edges.map(({ id, source }, i): [string, Point[]] => {
      const lane = lanes[i] ?? [];
      return [id, source === ends[0] ? lane : lane.toReversed()];
    }),
  );
  return Object.fromEntries(routes);
}
