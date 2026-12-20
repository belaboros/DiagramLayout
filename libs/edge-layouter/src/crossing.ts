// Where straight lines leave an outline.
import { cornerCentre, type Silhouette } from "./silhouette.ts";
import type { Point } from "./types.ts";

/**
 * Where a line leaves the outline in the given direction. `through` is a point of the line, seen from the
 * centre of the shape. The line must cross the shape: see `reachOf`.
 */
export function exitPoint(
  silhouette: Silhouette,
  through: Point,
  direction: Point,
): Point {
  const { centre } = silhouette;
  const t = stepsToExit(silhouette, through, direction);
  return [
    centre[0] + through[0] + t * direction[0],
    centre[1] + through[1] + t * direction[1],
  ];
}

/** Steps of `direction` from `through`, seen from the centre, to where the line leaves; may be negative. */
function stepsToExit(
  silhouette: Silhouette,
  through: Point,
  direction: Point,
): number {
  const { halfW, halfH } = silhouette;
  const [x, y] = through;
  const [dx, dy] = direction;
  const along = Math.min(exitAlong(x, dx, halfW), exitAlong(y, dy, halfH));
  const onBox: Point = [x + along * dx, y + along * dy];
  return exitCorner(silhouette, onBox, through, direction) ?? along;
}

/**
 * Where the endless line from `from` in a direction of length 1 is inside the outline, as distances from `from`.
 * Undefined if it is nowhere deeper inside than `margin`.
 */
export function insidePart(
  silhouette: Silhouette,
  from: Point,
  direction: Point,
  margin: number,
): [enter: number, leave: number] | undefined {
  const { centre } = silhouette;
  const [dx, dy] = direction;
  const seen: Point = [from[0] - centre[0], from[1] - centre[1]];
  const offset = Math.abs(seen[1] * dx - seen[0] * dy);
  if (offset >= reachOf(silhouette, [-dy, dx]) - margin) return undefined;
  return [
    -stepsToExit(silhouette, seen, [-dx, -dy]),
    stepsToExit(silhouette, seen, direction),
  ];
}

/** Steps until one coordinate leaves -half to half. */
function exitAlong(from: number, step: number, half: number): number {
  return step === 0 ? Infinity : (Math.sign(step) * half - from) / step;
}

/**
 * Steps until the line leaves through the cut of a corner, if `onBox`, where it leaves the box, is cut off. Uses
 * plain numbers instead of points, because it runs for every line and shape.
 */
function exitCorner(
  silhouette: Silhouette,
  onBox: Point,
  through: Point,
  direction: Point,
): number | undefined {
  const corner = cornerCentre(onBox, silhouette);
  if (!corner) return undefined;
  const { rx, ry, cut } = silhouette;
  // In units of the corner's size, seen from its centre.
  const px = (through[0] - corner[0]) / rx;
  const py = (through[1] - corner[1]) / ry;
  const ux = direction[0] / rx;
  const uy = direction[1] / ry;
  if (cut === "line") {
    const sx = Math.sign(onBox[0]);
    const sy = Math.sign(onBox[1]);
    return (1 - sx * px - sy * py) / (sx * ux + sy * uy);
  }
  const a = ux * ux + uy * uy;
  const b = px * ux + py * uy;
  const c = px * px + py * py - 1;
  return (Math.sqrt(Math.max(0, b * b - a * c)) - b) / a;
}

/**
 * How far the outline reaches from its centre in the direction of `normal`, times the length of `normal`.
 * A line with that normal crosses the shape if it passes the centre at a smaller distance.
 */
export function reachOf(silhouette: Silhouette, normal: Point): number {
  const { halfW, halfH, rx, ry, cut } = silhouette;
  const [nx, ny] = [Math.abs(normal[0]), Math.abs(normal[1])];
  if (rx === 0) return halfW * nx + halfH * ny;
  const [cx, cy] = [rx * nx, ry * ny];
  // Not Math.hypot, which is much slower: this runs for every line and shape.
  const corner =
    cut === "arc" ? Math.sqrt(cx * cx + cy * cy) : Math.max(cx, cy);
  return (halfW - rx) * nx + (halfH - ry) * ny + corner;
}

/** The point of the outline that reaches furthest in a direction, seen from the centre; one of them on a flat side. */
export function furthestPoint(
  { halfW, halfH, rx, ry, cut }: Silhouette,
  [dx, dy]: Point,
): Point {
  const [nx, ny] = [rx * Math.abs(dx), ry * Math.abs(dy)];
  const length = Math.hypot(nx, ny) || 1;
  const line: Point = nx >= ny ? [1, 0] : [0, 1];
  const [ux, uy] = cut === "arc" ? [nx / length, ny / length] : line;
  return [
    Math.sign(dx) * (halfW - rx + rx * ux),
    Math.sign(dy) * (halfH - ry + ry * uy),
  ];
}
