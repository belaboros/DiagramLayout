// Adapted from OntologyTools, apps/ontology-diagram-editor/src/layout/move-end.ts at 9c1f0ad (Apache 2.0).
import {
  pointOfEnd,
  rerouteEdges,
  type PlacedEnd,
  type Point,
} from "@diagram-layout/edge-layouter";
import type { Diagram, DiagramEdge } from "../model/diagram.ts";
import { withRoute } from "./routes.ts";
import { bendRadiusOf, isRightAngled, type Routing } from "./routing.ts";
import { withEdge } from "./with-edge.ts";

export type EdgeEnd = "source" | "target";

/** To 0.01, as the routes of edge-layouter. */
const round = (value: number) => Math.round(value * 100) / 100;

const samePoint = (a: Point, b: Point | undefined) =>
  a[0] === b?.[0] && a[1] === b[1];

/**
 * Puts one end of an edge at a place on the outline of its shape (FR-23). The other end and the bend points
 * stay, unless the algorithm is right-angled: then the edge gets a new route between its ends, and no other edge
 * changes (spec 0008, FR-9). Returns the same diagram if the end is there already, if the edge would have no length,
 * or if both ends of a loop would be in one place.
 */
export function moveEnd(
  diagram: Diagram,
  edgeId: string,
  which: EdgeEnd,
  to: PlacedEnd,
  routing?: Routing,
): Diagram {
  return withEdge(diagram, edgeId, (edge) => {
    const shape = diagram.shapes.find(({ id }) => id === edge[which]);
    if (!shape || isAt(edge.placed?.[which], to)) return edge;
    const placed = { ...edge.placed, [which]: to };
    if (routing && isRightAngled(routing)) {
      const moved = rerouted(diagram, { ...edge, placed }, routing);
      return hasOnePlace(moved) ? edge : moved;
    }
    const [x, y] = pointOfEnd(to, shape);
    const points = withEndAt(edge, which, [round(x), round(y)]);
    if (points.every((point) => samePoint(point, points[0]))) return edge;
    return { ...edge, points, placed };
  });
}

/** Both ends of a loop in the same place: its route would run back over itself. */
const hasOnePlace = ({ points: [first, ...others] }: DiagramEdge) =>
  first !== undefined && samePoint(first, others.at(-1));

function rerouted(
  { shapes, edges }: Diagram,
  edge: DiagramEdge,
  routing: Routing,
): DiagramEdge {
  const others = edges.filter(({ id }) => id !== edge.id);
  const keep = others.map(({ id }) => id);
  const input = { shapes, edges: [...others, edge] };
  const routes = rerouteEdges(input, [edge.source], { ...routing, keep });
  return withRoute(edge, routes[edge.id] ?? edge.points, bendRadiusOf(routing));
}

const isAt = (end: PlacedEnd | undefined, { side, at }: PlacedEnd) =>
  end?.side === side && end.at === at;

const withEndAt = ({ points }: DiagramEdge, which: EdgeEnd, point: Point) =>
  points.with(which === "source" ? 0 : -1, point);
