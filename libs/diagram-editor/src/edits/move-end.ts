// Adapted from OntologyTools, apps/ontology-diagram-editor/src/layout/move-end.ts at 9c1f0ad (Apache 2.0).
import {
  pointOfEnd,
  type PlacedEnd,
  type Point,
} from "@diagram-layout/edge-layouter";
import type { Diagram, DiagramEdge } from "../model/diagram.ts";
import { withEdge } from "./with-edge.ts";

export type EdgeEnd = "source" | "target";

/** To 0.01, as the routes of edge-layouter. */
const round = (value: number) => Math.round(value * 100) / 100;

const samePoint = (a: Point, b: Point | undefined) =>
  a[0] === b?.[0] && a[1] === b[1];

/**
 * Puts one end of an edge at a place on the outline of its shape (FR-23). The other end and the bend points
 * stay. Returns the same diagram if the end is there already, or if the edge would have no length.
 */
export function moveEnd(
  diagram: Diagram,
  edgeId: string,
  which: EdgeEnd,
  to: PlacedEnd,
): Diagram {
  return withEdge(diagram, edgeId, (edge) => {
    const shape = diagram.shapes.find(({ id }) => id === edge[which]);
    if (!shape || isAt(edge.placed?.[which], to)) return edge;
    const [x, y] = pointOfEnd(to, shape);
    const points = withEndAt(edge, which, [round(x), round(y)]);
    if (points.every((point) => samePoint(point, points[0]))) return edge;
    return { ...edge, points, placed: { ...edge.placed, [which]: to } };
  });
}

const isAt = (end: PlacedEnd | undefined, { side, at }: PlacedEnd) =>
  end?.side === side && end.at === at;

const withEndAt = ({ points }: DiagramEdge, which: EdgeEnd, point: Point) =>
  points.with(which === "source" ? 0 : -1, point);
