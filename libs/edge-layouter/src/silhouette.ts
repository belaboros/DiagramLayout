// A shape seen from its centre: half its size and its corners. Every outline is a box whose corners are cut
// off by an arc or, for a diamond, by a straight line. All outlines are convex and symmetric to their centre.
import type { LayoutShape, Point } from "./types.ts";

export interface Silhouette {
  centre: Point;
  halfW: number;
  halfH: number;
  /** Size of a cut corner; both 0 for a sharp one. */
  rx: number;
  ry: number;
  cut: "arc" | "line";
}

function cornerSize({ w, h, outline }: LayoutShape): Point {
  switch (outline.kind) {
    case "rect":
      return [Math.min(outline.radius, w / 2), Math.min(outline.radius, h / 2)];
    case "pill":
      return [Math.min(w, h) / 2, Math.min(w, h) / 2];
    case "ellipse":
    case "diamond":
      return [w / 2, h / 2];
  }
}

export function silhouetteOf(shape: LayoutShape): Silhouette {
  const { x, y, w, h, outline } = shape;
  const [cutW, cutH] = cornerSize(shape);
  // A corner without width or height, as in a shape drawn as a line, cuts nothing off.
  const [rx, ry] = cutW > 0 && cutH > 0 ? [cutW, cutH] : [0, 0];
  return {
    centre: [x + w / 2, y + h / 2],
    halfW: w / 2,
    halfH: h / 2,
    rx,
    ry,
    cut: outline.kind === "diamond" ? "line" : "arc",
  };
}

/**
 * The centre of the corner that cuts off this point of the box border, if any. The point and the result are
 * seen from the centre of the shape.
 */
export function cornerCentre(
  [x, y]: Point,
  { halfW, halfH, rx, ry }: Silhouette,
): Point | undefined {
  const [cx, cy] = [halfW - rx, halfH - ry];
  if (rx === 0 || Math.abs(x) <= cx || Math.abs(y) <= cy) return undefined;
  return [Math.sign(x) * cx, Math.sign(y) * cy];
}

/** The direction away from the shape at a point of the outline that lies on a cut corner. */
export function cornerNormal(
  silhouette: Silhouette,
  point: Point,
): Point | undefined {
  const { centre, rx, ry, cut } = silhouette;
  const seen: Point = [point[0] - centre[0], point[1] - centre[1]];
  const corner = cornerCentre(seen, silhouette);
  if (!corner) return undefined;
  const [dx, dy] = [seen[0] - corner[0], seen[1] - corner[1]];
  return cut === "arc"
    ? [dx / (rx * rx), dy / (ry * ry)]
    : [Math.sign(dx) / rx, Math.sign(dy) / ry];
}
