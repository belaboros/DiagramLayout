// What happens to the edges when shapes change (FR-20 to FR-22). The routes come from edge-layouter.
import {
  attachEnds,
  rerouteEdges,
  type LayoutOptions,
  type Point,
} from "@diagram-layout/edge-layouter";
import type {
  Diagram,
  DiagramEdge,
  DiagramShape,
  EdgeLook,
} from "../model/diagram.ts";
import { isInsideFrame, treeOf } from "../model/tree.ts";

/** The chosen algorithm, and the distance between parallel edges. */
export type Routing = Pick<LayoutOptions, "algorithm" | "parallelGap">;

/** Shapes that move together, with the edges between them. */
export interface Shift {
  moved: ReadonlySet<string>;
  dx: number;
  dy: number;
}

/**
 * The router rounds to 0.01. After shapes were moved together, a value on the border between two steps can be
 * rounded to the other one, so routes one step apart are the same; half a step more allows for inexact sums.
 */
const SAME_PLACE = 0.015;

const isSamePlace = ([x, y]: Point, other: Point | undefined) =>
  other !== undefined &&
  Math.abs(x - other[0]) < SAME_PLACE &&
  Math.abs(y - other[1]) < SAME_PLACE;

const samePoints = (a: readonly Point[], b: readonly Point[]) =>
  a.length === b.length && a.every((point, i) => isSamePlace(point, b[i]));

/** The router's own corners are sharp, also if Layout Nodes rounded the ones before. */
const sharp = (look: EdgeLook): EdgeLook =>
  look.bendRadius === undefined ? look : { ...look, bendRadius: undefined };

/** The edge with this route from the router; the same object if it has it already. */
export const withRoute = (
  edge: DiagramEdge,
  points: readonly Point[],
): DiagramEdge =>
  samePoints(edge.points, points)
    ? edge
    : {
        ...edge,
        points,
        look: sharp(edge.look),
        hasRoutedCorners: points.length > 2 || undefined,
      };

const hasBendPoints = ({ points, hasRoutedCorners }: DiagramEdge) =>
  points.length > 2 && hasRoutedCorners !== true;

/**
 * The diagram with the changed shapes. An edge between two shifted shapes moves along, an edge inside a frame
 * keeps its bend points if it has any, and every other edge of a changed shape gets a new route that keeps
 * placed ends.
 */
export function withShapes(
  before: Diagram,
  changed: ReadonlyMap<string, DiagramShape>,
  routing: Routing,
  shift?: Shift,
): Diagram {
  const shapes = before.shapes.map((shape) => changed.get(shape.id) ?? shape);
  const tree = treeOf(shapes);
  const isShifted = ({ source, target }: DiagramEdge) =>
    shift?.moved.has(source) === true && shift.moved.has(target);
  const isTouched = ({ source, target }: DiagramEdge) =>
    changed.has(source) || changed.has(target);

  const rerouted = new Set<string>();
  const edges = before.edges.map((edge) => {
    if (!isTouched(edge)) return edge;
    if (shift && isShifted(edge)) return shiftEdge(edge, shift);
    if (hasBendPoints(edge) && isInsideFrame(edge, tree))
      return {
        ...edge,
        points: attachEnds({ shapes, edges: [edge] }, edge.id),
      };
    rerouted.add(edge.id);
    return edge;
  });
  if (rerouted.size === 0) return { shapes, edges };

  const keep = edges.flatMap(({ id }) => (rerouted.has(id) ? [] : [id]));
  const options = { ...routing, keep };
  const routes = rerouteEdges({ shapes, edges }, [...changed.keys()], options);
  return {
    shapes,
    edges: edges.map((edge) =>
      rerouted.has(edge.id)
        ? withRoute(edge, routes[edge.id] ?? edge.points)
        : edge,
    ),
  };
}

const shiftEdge = (edge: DiagramEdge, { dx, dy }: Shift): DiagramEdge => ({
  ...edge,
  points: edge.points.map(([x, y]): Point => [x + dx, y + dy]),
});
