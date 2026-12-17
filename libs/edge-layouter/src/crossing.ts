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
  const { centre, halfW, halfH } = silhouette;
  const [x, y] = through;
  const [dx, dy] = direction;
  const along = Math.min(exitAlong(x, dx, halfW), exitAlong(y, dy, halfH));
  const onBox: Point = [x + along * dx, y + along * dy];
  const t = exitCorner(silhouette, onBox, through, direction) ?? along;
  return [centre[0] + x + t * dx, centre[1] + y + t * dy];
}

/** Steps until one coordinate leaves -half to half. */
function exitAlong(from: number, step: number, half: number): number {
  return step === 0 ? Infinity : (Math.sign(step) * half - from) / step;
}

/** Steps until the line leaves through the cut of a corner, if `onBox`, where it leaves the box, is cut off. */
function exitCorner(
  silhouette: Silhouette,
  onBox: Point,
  [x, y]: Point,
  [dx, dy]: Point,
): number | undefined {
  const corner = cornerCentre(onBox, silhouette);
  if (!corner) return undefined;
  const { rx, ry, cut } = silhouette;
  const [cx, cy] = corner;
  // In units of the corner's size, seen from its centre.
  const [px, py, ux, uy] = [(x - cx) / rx, (y - cy) / ry, dx / rx, dy / ry];
  if (cut === "line") {
    const [sx, sy] = [Math.sign(onBox[0]), Math.sign(onBox[1])];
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
  const corner =
    cut === "arc" ? Math.hypot(rx * nx, ry * ny) : Math.max(rx * nx, ry * ny);
  return (halfW - rx) * nx + (halfH - ry) * ny + corner;
}
