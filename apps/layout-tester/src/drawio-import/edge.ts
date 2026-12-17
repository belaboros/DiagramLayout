// A draw.io edge to an edge of the neutral diagram (FR-13). A connection point fixed to the outline becomes a
// placed end.
import {
  labelPosition,
  type Arrowhead,
  type DiagramEdge,
  type EdgeLabel,
  type EdgeLook,
} from "@diagram-layout/diagram-editor";
import {
  attachEnds,
  nearestEnd,
  pointOfEnd,
  type LayoutShape,
  type PlacedEnd,
  type Point,
} from "@diagram-layout/edge-layouter";
import type { Cell, Geometry } from "./cells.ts";
import {
  colorOf,
  dashOf,
  numberOf,
  strokeWidthOf,
  type Style,
} from "./style.ts";
import { linesOf } from "./text.ts";

const FONT_SIZE = 11;

type ClosedHead = "triangle" | "diamond" | "circle";
const CLOSED_HEADS: ReadonlyMap<string, ClosedHead> = new Map([
  ["classic", "triangle"],
  ["classicThin", "triangle"],
  ["block", "triangle"],
  ["blockThin", "triangle"],
  ["diamond", "diamond"],
  ["diamondThin", "diamond"],
  ["oval", "circle"],
  ["circle", "circle"],
]);

function headOf(
  style: Style,
  end: "start" | "end",
  byDefault: string,
): Arrowhead {
  const name = style.values.get(`${end}Arrow`) ?? byDefault;
  if (name.startsWith("open")) return "arrow";
  const closed = CLOSED_HEADS.get(name);
  if (!closed) return "none";
  return style.values.get(`${end}Fill`) === "0" ? `hollow-${closed}` : closed;
}

const lookOf = (style: Style): EdgeLook => ({
  stroke: colorOf(style, "strokeColor", "#000000") ?? "none",
  strokeWidth: strokeWidthOf(style),
  ...dashOf(style),
  start: headOf(style, "start", "none"),
  end: headOf(style, "end", "classic"),
});

/** An end with a fixed connection point in draw.io. */
interface FixedEnd {
  placed: PlacedEnd;
  point: Point;
  /** "Copy for Draw.io" fixes automatic ends too, and marks them. */
  isAutomatic: boolean;
}

/** Undefined if the place isn't exactly on the border of the box. */
function onBorder(x: number, y: number): PlacedEnd | undefined {
  const isPart = (value: number) => value >= 0 && value <= 1;
  if (!isPart(x) || !isPart(y)) return undefined;
  if (Number.isInteger(y)) return { side: y === 0 ? "top" : "bottom", at: x };
  if (Number.isInteger(x)) return { side: x === 0 ? "left" : "right", at: y };
  return undefined;
}

/** Where the style fixes an end: in a side of the box at best, and as a point. */
function connectionOf(
  style: Style,
  name: "exit" | "entry",
  { x, y, w, h }: LayoutShape,
): { border?: PlacedEnd; point: Point } | undefined {
  const value = (key: string) => numberOf(style, name + key);
  const [across, down] = [value("X"), value("Y")];
  if (across === undefined || down === undefined) return undefined;
  const [dx, dy] = [value("Dx") ?? 0, value("Dy") ?? 0];
  return {
    border: dx === 0 && dy === 0 ? onBorder(across, down) : undefined,
    point: [x + across * w + dx, y + down * h + dy],
  };
}

/** Shares in a style may be rounded, so a point this near to the outline is on it. */
const ON_OUTLINE = 1;

/** `nearest` is the point of the outline that is nearest to `point`. No outline has dents, so the centre is behind it. */
function isInside(point: Point, nearest: Point, { x, y, w, h }: LayoutShape) {
  const [dx, dy] = [point[0] - nearest[0], point[1] - nearest[1]];
  const inwards = dx * (x + w / 2 - nearest[0]) + dy * (y + h / 2 - nearest[1]);
  return inwards > 0 && Math.hypot(dx, dy) > ON_OUTLINE;
}

/** Undefined also for a point inside the shape: that end faces the other shape or the nearest bend point. */
function fixedEnd(
  style: Style,
  name: "exit" | "entry",
  shape: LayoutShape,
): FixedEnd | undefined {
  const connection = connectionOf(style, name, shape);
  if (!connection) return undefined;
  const { border, point } = connection;
  const placed = border ?? nearestEnd(point, shape);
  const marked = style.values.get("dlAuto")?.split(",") ?? [];
  const isAutomatic = marked.includes(name === "exit" ? "source" : "target");
  if (isAutomatic) return { placed, point, isAutomatic };
  const onOutline = pointOfEnd(placed, shape);
  if (!border && isInside(point, onOutline, shape)) return undefined;
  return { placed, point: onOutline, isAutomatic };
}

const placedOnly = (end: FixedEnd | undefined) =>
  end && !end.isAutomatic ? end.placed : undefined;

/** The fixed ends as they are, and the other ones aimed at the nearest bend point or the other shape. */
function routeOf(
  bends: readonly Point[],
  [source, target]: readonly [LayoutShape, LayoutShape],
  start: FixedEnd | undefined,
  end: FixedEnd | undefined,
): Point[] {
  if (start && end) return [start.point, ...bends, end.point];
  const shapes = source === target ? [source] : [source, target];
  const edge = {
    id: "edge",
    source: source.id,
    target: target.id,
    points: [[0, 0] as Point, ...bends, [0, 0] as Point],
    placed: { source: start?.placed, target: end?.placed },
  };
  return attachEnds({ shapes, edges: [edge] }, edge.id);
}

/** The point at this part of the length of a route, and `aside` units beside it, as draw.io counts them. */
function pointAlong(points: readonly Point[], part: number, aside: number) {
  const segments = points.slice(1).map((to, i) => {
    const from = points[i] ?? to;
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    return { from, to, length };
  });
  let rest = segments.reduce((sum, { length }) => sum + length, 0) * part;
  for (const [i, { from, to, length }] of segments.entries()) {
    if (length > 0 && (rest <= length || i === segments.length - 1)) {
      const [ux, uy] = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
      return [
        from[0] + ux * rest + uy * aside,
        from[1] + uy * rest - ux * aside,
      ] as const;
    }
    rest -= length;
  }
  return points[0] ?? ([0, 0] as const);
}

const round = (value: number) => Math.round(value * 100) / 100 + 0;

/** A label at its place in draw.io: -1 to 1 along the route, 0 is the middle. */
function labelAt(
  lines: EdgeLabel["lines"],
  { x, y, isRelative, offset }: Geometry,
  points: readonly Point[],
): EdgeLabel {
  const [along, aside] = isRelative ? [x, y] : [0, 0];
  const at = pointAlong(points, (along + 1) / 2, aside);
  const middle = labelPosition({ points });
  return {
    lines,
    dx: round(at[0] + offset[0] - middle[0]),
    dy: round(at[1] + offset[1] - middle[1]),
  };
}

export interface ReadEdge {
  edge: DiagramEdge;
  /** The editor shows one label per edge. */
  labelsLeftOut: number;
}

/** `labels` are the cells in the edge, and `origin` is where the cell that holds the edge is. */
export function edgeOf(
  cell: Cell,
  labels: readonly Cell[],
  [source, target]: readonly [LayoutShape, LayoutShape],
  origin: Point,
): ReadEdge {
  const { id, style, geometry } = cell;
  const bends = geometry.points.map(([x, y]): Point => [
    x + origin[0],
    y + origin[1],
  ]);
  const start = fixedEnd(style, "exit", source);
  const end = fixedEnd(style, "entry", target);
  const points = routeOf(bends, [source, target], start, end);
  const placed = { source: placedOnly(start), target: placedOnly(end) };
  const [label, ...others] = [cell, ...labels].flatMap((one) => {
    const lines = linesOf(one.value, one.style, { size: FONT_SIZE });
    return lines.length > 0 ? [labelAt(lines, one.geometry, points)] : [];
  });
  return {
    edge: {
      id,
      source: source.id,
      target: target.id,
      points,
      ...((placed.source ?? placed.target)
        ? {
            placed: {
              ...(placed.source && { source: placed.source }),
              ...(placed.target && { target: placed.target }),
            },
          }
        : {}),
      look: lookOf(style),
      ...(label && { label }),
    },
    labelsLeftOut: others.length,
  };
}
