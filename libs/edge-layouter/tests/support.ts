// Helpers for the tests of this library. Outlines are sampled here from their definition, so the tests don't
// rely on the geometry they check.
import type { LayoutShape, Outline, Point } from "../src/index.ts";

export const RECT: Outline = { kind: "rect", radius: 0 };

/** One of each outline, rounded and extreme ones included. */
export const OUTLINES: [name: string, outline: Outline][] = [
  ["rectangle", RECT],
  ["rounded rectangle", { kind: "rect", radius: 12 }],
  ["pill", { kind: "pill" }],
  ["ellipse", { kind: "ellipse" }],
  ["diamond", { kind: "diamond" }],
];

/** A shape from its centre. */
export function shapeAt(
  id: string,
  [cx, cy]: Point,
  [w, h]: Point,
  outline: Outline = RECT,
): LayoutShape {
  return { id, x: cx - w / 2, y: cy - h / 2, w, h, outline };
}

export function centreOf({ x, y, w, h }: LayoutShape): Point {
  return [x + w / 2, y + h / 2];
}

function cornerRadii({ w, h, outline }: LayoutShape): Point {
  const pill = outline.kind === "pill" ? Math.min(w, h) / 2 : Infinity;
  const radius = outline.kind === "rect" ? outline.radius : pill;
  return [Math.min(radius, w / 2), Math.min(radius, h / 2)];
}

/** Remembers the result for each shape; sampling is slow. */
function cached<T>(compute: (shape: LayoutShape) => T) {
  const results = new WeakMap<LayoutShape, T>();
  return (shape: LayoutShape): T => {
    const known = results.get(shape);
    if (known !== undefined) return known;
    const result = compute(shape);
    results.set(shape, result);
    return result;
  };
}

/** The outline as a closed polygon, clockwise on the screen. */
export const polygonOf = cached(sampleOutline);

function sampleOutline(shape: LayoutShape): Point[] {
  const { w, h } = shape;
  const [cx, cy] = centreOf(shape);
  if (shape.outline.kind === "diamond")
    return [
      [cx, cy - h / 2],
      [cx + w / 2, cy],
      [cx, cy + h / 2],
      [cx - w / 2, cy],
    ];
  const [rx, ry] = cornerRadii(shape);
  const perCorner = 100;
  return [0, 1, 2, 3].flatMap((corner) => {
    const [sx, sy] = [
      corner === 0 || corner === 3 ? 1 : -1,
      corner < 2 ? 1 : -1,
    ];
    return Array.from({ length: perCorner + 1 }, (_, i): Point => {
      const angle = ((corner + i / perCorner) * Math.PI) / 2;
      return [
        cx + sx * (w / 2 - rx) + rx * Math.cos(angle),
        cy + sy * (h / 2 - ry) + ry * Math.sin(angle),
      ];
    });
  });
}

function distanceToSegment([x, y]: Point, [ax, ay]: Point, [bx, by]: Point) {
  const [dx, dy] = [bx - ax, by - ay];
  const squared = dx * dx + dy * dy;
  const along = squared === 0 ? 0 : ((x - ax) * dx + (y - ay) * dy) / squared;
  const t = Math.min(1, Math.max(0, along));
  return Math.hypot(x - ax - t * dx, y - ay - t * dy);
}

/** How far a point is from the drawn outline of a shape. */
export function distanceToOutline(point: Point, shape: LayoutShape): number {
  const polygon = polygonOf(shape);
  return polygon.reduce((nearest, from, i) => {
    const to = polygon[(i + 1) % polygon.length] ?? from;
    return Math.min(nearest, distanceToSegment(point, from, to));
  }, Infinity);
}

/** How far a point is from the endless line through two others. */
export function distanceToLine(
  [x, y]: Point,
  [ax, ay]: Point,
  [bx, by]: Point,
): number {
  const [dx, dy] = [bx - ax, by - ay];
  return Math.abs((x - ax) * dy - (y - ay) * dx) / Math.hypot(dx, dy);
}

export function lengthOf(route: readonly Point[]): number {
  return route.reduce((length, [x, y], i) => {
    const [fromX, fromY] = route[i - 1] ?? [x, y];
    return length + Math.hypot(x - fromX, y - fromY);
  }, 0);
}

const DIRECTIONS = Array.from({ length: 360 }, (_, i): Point => {
  const angle = (i * Math.PI) / 180;
  return [Math.cos(angle), Math.sin(angle)];
});

/** How far a shape reaches in each direction. */
const extentsOf = cached((shape) => {
  const polygon = polygonOf(shape);
  return DIRECTIONS.map(([dx, dy]) =>
    polygon.reduce((far, [x, y]) => Math.max(far, x * dx + y * dy), -Infinity),
  );
});

/** Whether a straight line fits between two outlines, tried in 360 directions. */
export function areSampledApart(a: LayoutShape, b: LayoutShape): boolean {
  const [first, second] = [extentsOf(a), extentsOf(b)];
  const half = DIRECTIONS.length / 2;
  return first.some((reach, i) => {
    const opposite = second[(i + half) % DIRECTIONS.length] ?? NaN;
    return -opposite - reach > 0.02;
  });
}
