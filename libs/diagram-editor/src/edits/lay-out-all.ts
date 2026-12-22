import { layoutEdges } from "@diagram-layout/edge-layouter";
import type { Diagram, DiagramEdge } from "../model/diagram.ts";
import { edgesInsideFrames } from "../model/tree.ts";
import { withRoute } from "./routes.ts";
import { bendRadiusOf, type Routing } from "./routing.ts";

/**
 * "Layout Edges" (FR-18): a new route for every edge that isn't inside a frame. Placed ends of these edges
 * become automatic. Returns the same diagram if it is laid out like this already.
 */
export function layOutAll(diagram: Diagram, routing: Routing): Diagram {
  const inside = edgesInsideFrames(diagram);
  const routes = layoutEdges(diagram, { ...routing, keep: [...inside] });
  const bendRadius = bendRadiusOf(routing);
  const edges = diagram.edges.map((edge) =>
    inside.has(edge.id)
      ? edge
      : withRoute(
          withAutomaticEnds(edge),
          routes[edge.id] ?? edge.points,
          bendRadius,
        ),
  );
  const isSame = edges.every((edge, i) => edge === diagram.edges[i]);
  return isSame ? diagram : { ...diagram, edges };
}

const withAutomaticEnds = (edge: DiagramEdge): DiagramEdge =>
  edge.placed ? { ...edge, placed: undefined } : edge;
