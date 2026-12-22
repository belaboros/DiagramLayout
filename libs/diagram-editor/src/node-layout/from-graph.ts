// The diagram with the places and routes of the layouter.
import type { Point } from "@diagram-layout/edge-layouter";
import { union } from "../edits/boxes.ts";
import { labelPosition } from "../edits/labels.ts";
import type {
  Box,
  Diagram,
  DiagramEdge,
  DiagramShape,
} from "../model/diagram.ts";
import type { BlockOf } from "./blocks.ts";
import { corners, onOutline, squared } from "./clip.ts";
import { sideMiddle } from "./ports.ts";
import { movesWithBlock, type EdgeEnds, type InnerEnd } from "./to-graph.ts";
import type { PlacedEdge, PlacedGraph } from "./types.ts";

export interface PlacedInput {
  diagram: Diagram;
  blockOf: BlockOf;
  ends: ReadonlyMap<string, EdgeEnds>;
  placed: PlacedGraph;
  /** Undefined: sharp corners. */
  bendRadius: number | undefined;
}

/** As the edge layouter: 0.01, so that results are the same on every machine. */
const rounded = (value: number) => Math.round(value * 100) / 100;
const roundedPoint = ([x, y]: Point): Point => [rounded(x), rounded(y)];

function placeOf<T>(places: ReadonlyMap<string, T>, id: string): T {
  const place = places.get(id);
  if (place === undefined)
    throw new Error(`The layout has no place for "${id}"`);
  return place;
}

/** How far the layout has to move so that the diagram stays where it was: at its top-left corner. */
function originOf({ diagram, placed }: PlacedInput): Point {
  const before = union(diagram.shapes);
  const after = union([...placed.nodes.values()]);
  if (!before || !after) return [0, 0];
  return [before.x - after.x, before.y - after.y];
}

type ShiftOf = (block: string) => Point;

function placeShape(
  shape: DiagramShape,
  { blockOf, placed }: PlacedInput,
  [ox, oy]: Point,
  shiftOf: ShiftOf,
): DiagramShape {
  const block = blockOf(shape.id);
  if (block !== undefined) {
    const [dx, dy] = shiftOf(block);
    return { ...shape, x: shape.x + dx, y: shape.y + dy };
  }
  const { x, y, w, h } = placeOf<Box>(placed.nodes, shape.id);
  const box = [x + ox, y + oy, w, h].map(rounded);
  const [left = 0, top = 0, width = 0, height = 0] = box;
  return { ...shape, x: left, y: top, w: width, h: height };
}

/** From the outline of the shape to where the layouter's route starts. */
function startAt(
  shape: DiagramShape | undefined,
  inner: InnerEnd | undefined,
  points: readonly Point[],
): Point[] {
  const [start, next] = points;
  if (!shape || !start || !next) return [];
  if (inner) return [sideMiddle(shape, inner.side), start];
  return [onOutline(start, next, shape)];
}

function withLabelAt(edge: DiagramEdge, centre: Point | undefined) {
  const { label, points } = edge;
  if (!label || !centre) return edge;
  const [x, y] = labelPosition({ points });
  const [dx, dy] = [rounded(centre[0] - x), rounded(centre[1] - y)];
  return { ...edge, label: { ...label, dx, dy } };
}

function routedEdge(
  edge: DiagramEdge,
  route: PlacedEdge,
  input: PlacedInput,
  shapes: ReadonlyMap<string, DiagramShape>,
): DiagramEdge {
  const { source, target } = input.ends.get(edge.id) ?? {};
  const backwards = route.points.toReversed();
  const points = corners(
    squared(
      [
        ...startAt(shapes.get(edge.source), source, route.points),
        ...route.points.slice(1, -1),
        ...startAt(shapes.get(edge.target), target, backwards).toReversed(),
      ].map(roundedPoint),
    ),
  );
  const routed: DiagramEdge = {
    ...edge,
    points,
    look: { ...edge.look, bendRadius: input.bendRadius },
    placed: undefined,
    hasRoutedCorners: points.length > 2 || undefined,
  };
  return withLabelAt(routed, route.label);
}

const shifted =
  ([dx, dy]: Point) =>
  ([x, y]: Point): Point => [x + dx, y + dy];

export function fromGraph(input: PlacedInput): Diagram {
  const { diagram, blockOf, placed } = input;
  const origin = originOf(input);
  const before = new Map(diagram.shapes.map((shape) => [shape.id, shape]));
  const shiftOf: ShiftOf = (block) => {
    const { x, y } = placeOf<Box>(placed.nodes, block);
    const old = before.get(block);
    return [
      rounded(x + origin[0] - (old?.x ?? 0)),
      rounded(y + origin[1] - (old?.y ?? 0)),
    ];
  };
  const shapes = diagram.shapes.map((shape) =>
    placeShape(shape, input, origin, shiftOf),
  );
  const after = new Map(shapes.map((shape) => [shape.id, shape]));
  const move = shifted(origin);
  const edges = diagram.edges.map((edge) => {
    if (movesWithBlock(edge, blockOf)) {
      const shift = shiftOf(blockOf(edge.source) ?? "");
      return { ...edge, points: edge.points.map(shifted(shift)) };
    }
    const { points, label } = placeOf(placed.edges, edge.id);
    const route: PlacedEdge = {
      points: points.map(move),
      ...(label ? { label: move(label) } : {}),
    };
    return routedEdge(edge, route, input, after);
  });
  return { shapes, edges };
}
