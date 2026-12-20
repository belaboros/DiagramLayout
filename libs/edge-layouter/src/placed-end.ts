// From a placed end to its point on the drawn outline, and from any point to the nearest placed end.
// Adapted from OntologyTools, apps/ontology-diagram-editor/src/layout/outline.ts at 9c1f0ad (Apache 2.0).
// An end is measured on the box; beside a cut corner its point is moved towards the centre of that corner
// until it is on the outline.
import { cornerCentre, silhouetteOf, type Silhouette } from "./silhouette.ts";
import type { LayoutShape, PlacedEnd, Point, Side } from "./types.ts";

/** In order of preference when several sides are equally near. */
const SIDES: readonly Side[] = ["top", "right", "bottom", "left"];
/** Distances closer together than this count as equal. */
const SAME = 1e-6;
/** Decimals of a stored place along a side. */
const PLACE_PRECISION = 1e6;

const isHorizontal = (side: Side) => side === "top" || side === "bottom";
const clamp = (value: number, limit: number) =>
  Math.min(limit, Math.max(-limit, value));

/** The point of a placed end on the drawn outline. It moves with its shape. */
export function pointOfEnd(end: PlacedEnd, shape: LayoutShape): Point {
  const silhouette = silhouetteOf(shape);
  const onBox = boxPoint(end, silhouette);
  const [x, y] = ontoOutline(onBox, silhouette);
  return [silhouette.centre[0] + x, silhouette.centre[1] + y];
}

function boxPoint(
  { side, at }: PlacedEnd,
  { halfW, halfH }: Silhouette,
): Point {
  return isHorizontal(side)
    ? [(2 * at - 1) * halfW, side === "top" ? -halfH : halfH]
    : [side === "left" ? -halfW : halfW, (2 * at - 1) * halfH];
}

function ontoOutline(point: Point, silhouette: Silhouette): Point {
  const corner = cornerCentre(point, silhouette);
  if (!corner) return point;
  const { rx, ry, cut } = silhouette;
  const [dx, dy] = [point[0] - corner[0], point[1] - corner[1]];
  const [ux, uy] = [Math.abs(dx) / rx, Math.abs(dy) / ry];
  const reach = cut === "arc" ? Math.hypot(ux, uy) : ux + uy;
  return [corner[0] + dx / reach, corner[1] + dy / reach];
}

/** A point of the outline as the place on the box it belongs to, seen from the centre of the shape. */
interface Candidate {
  side: Side;
  along: number;
  distance: number;
}

/**
 * The placed end whose point is nearest to `point`, from inside or outside the shape. At equal distances the
 * order is top, right, bottom, left.
 */
export function nearestEnd(point: Point, shape: LayoutShape): PlacedEnd {
  const silhouette = silhouetteOf(shape);
  const { side, along } = nearestPlace(point, silhouette);
  const half = isHorizontal(side) ? silhouette.halfW : silhouette.halfH;
  return { side, at: placeAlong(along, half) };
}

/** How far a point is from the outline, from inside or outside the shape. */
export const distanceToOutline = (point: Point, silhouette: Silhouette) =>
  nearestPlace(point, silhouette).distance;

function nearestPlace(point: Point, silhouette: Silhouette): Candidate {
  const { centre, rx } = silhouette;
  const from: Point = [point[0] - centre[0], point[1] - centre[1]];
  const candidates = SIDES.map((side) => onSide(from, side, silhouette));
  if (rx > 0) {
    for (const across of ["top", "bottom"] as const)
      for (const down of ["right", "left"] as const)
        candidates.push(onCorner(from, across, down, silhouette));
  }
  return candidates.reduce(
    (best, next) => (next.distance < best.distance - SAME ? next : best),
    onSide(from, "top", silhouette),
  );
}

function placeAlong(along: number, half: number): number {
  if (half <= 0) return 0.5;
  const at = (clamp(along, half) / half + 1) / 2;
  return Math.round(at * PLACE_PRECISION) / PLACE_PRECISION;
}

/** The nearest point of the straight part of a side. */
function onSide([x, y]: Point, side: Side, outline: Silhouette): Candidate {
  const { halfW, halfH, rx, ry } = outline;
  if (isHorizontal(side)) {
    const along = clamp(x, halfW - rx);
    const border = side === "top" ? -halfH : halfH;
    return { side, along, distance: Math.hypot(x - along, y - border) };
  }
  const along = clamp(y, halfH - ry);
  const border = side === "left" ? -halfW : halfW;
  return { side, along, distance: Math.hypot(x - border, y - along) };
}

/** The nearest point of the corner between the sides `across` and `down`. */
function onCorner(
  [x, y]: Point,
  across: "top" | "bottom",
  down: "left" | "right",
  silhouette: Silhouette,
): Candidate {
  const { halfW, halfH, rx, ry } = silhouette;
  const [sx, sy] = [down === "left" ? -1 : 1, across === "top" ? -1 : 1];
  const [cx, cy] = [halfW - rx, halfH - ry];
  const local: Point = [x * sx - cx, y * sy - cy];
  const [ux, uy] = nearestOnCut(local, silhouette);
  const distance = Math.hypot(rx * ux - local[0], ry * uy - local[1]);
  // Away from the centre of the corner to the box; on its diagonal both sides are equally near.
  const acrossFirst = SIDES.indexOf(across) < SIDES.indexOf(down);
  const toAcross = Math.abs(uy - ux) < SAME ? acrossFirst : uy > ux;
  return toAcross
    ? { side: across, along: sx * (cx + rx * Math.min(1, ux / uy)), distance }
    : { side: down, along: sy * (cy + ry * Math.min(1, uy / ux)), distance };
}

/** The nearest point of a cut corner, seen from its centre, in units of its size. */
function nearestOnCut([x, y]: Point, { rx, ry, cut }: Silhouette): Point {
  if (cut === "arc") {
    const angle = nearestAngle(x, y, rx, ry);
    return [Math.cos(angle), Math.sin(angle)];
  }
  // From (0, ry) to (rx, 0).
  const along = (x * rx - (y - ry) * ry) / (rx * rx + ry * ry);
  const ux = Math.min(1, Math.max(0, along));
  return [ux, 1 - ux];
}

/** The angle (0 to 90°) of the point of a quarter ellipse that is nearest to (x, y), both seen from its centre. */
function nearestAngle(x: number, y: number, rx: number, ry: number): number {
  const distance = (angle: number) =>
    Math.hypot(rx * Math.cos(angle) - x, ry * Math.sin(angle) - y);
  const steps = 16;
  const step = Math.PI / 2 / steps;
  let best = 0;
  for (let i = 1; i <= steps; i++)
    if (distance(i * step) < distance(best * step)) best = i;
  let lo = Math.max(0, best - 1) * step;
  let hi = Math.min(steps, best + 1) * step;
  for (let i = 0; i < 40; i++) {
    const third = (hi - lo) / 3;
    if (distance(lo + third) <= distance(hi - third)) hi -= third;
    else lo += third;
  }
  return (lo + hi) / 2;
}
