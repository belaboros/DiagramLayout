// The geometry of what the canvas draws, shared by the views and the SVG export (spec 0006) so that both stay
// the same.
import type { Outline, Point } from "@diagram-layout/edge-layouter";
import { arrangeGrid } from "../edits/grids.ts";
import type {
  Box,
  DiagramShape,
  TextLine,
  TextPosition,
} from "../model/diagram.ts";
import { centreOf, TEXT_INSET } from "../model/measures.ts";
import type { ShapeTree } from "../model/tree.ts";

const LINE_HEIGHT = 1.2;

/** The SVG element that draws the outline of a shape, and its geometry. */
export type DrawnOutline =
  | {
      tag: "ellipse";
      attrs: { cx: number; cy: number; rx: number; ry: number };
    }
  | { tag: "polygon"; attrs: { points: string } }
  | {
      tag: "rect";
      attrs: {
        x: number;
        y: number;
        width: number;
        height: number;
        rx: number;
        ry: number;
      };
    };

/** The outline of a shape, as edge-layouter computes with it. */
export function outlineOf(shape: Box & { outline: Outline }): DrawnOutline {
  const { x, y, w, h, outline } = shape;
  const [cx, cy] = centreOf(shape);
  switch (outline.kind) {
    case "ellipse":
      return { tag: "ellipse", attrs: { cx, cy, rx: w / 2, ry: h / 2 } };
    case "diamond": {
      const corners = [
        [cx, y],
        [x + w, cy],
        [cx, y + h],
        [x, cy],
      ];
      return { tag: "polygon", attrs: { points: corners.join(" ") } };
    }
    default: {
      const radius = outline.kind === "rect" ? outline.radius : Infinity;
      const r = Math.min(radius, w / 2, h / 2);
      return {
        tag: "rect",
        attrs: { x, y, width: w, height: h, rx: r, ry: r },
      };
    }
  }
}

/** Where the lines of a text block are: one `x` for all, the middle `y` of each line. */
export interface TextPlaces {
  x: number;
  ys: number[];
  anchor: "start" | "middle";
}

function topOf(at: TextPosition, { y, h }: Box, height: number): number {
  if (at === "middle") return y + (h - height) / 2;
  if (at === "bottom-left") return y + h - TEXT_INSET.y - height;
  return y + TEXT_INSET.y;
}

/** Lines of text one below the other at a place in a box. */
export function textPlaces(
  lines: readonly TextLine[],
  box: Box,
  at: TextPosition,
): TextPlaces {
  const heights = lines.map(({ font }) => font.size * LINE_HEIGHT);
  const isLeft = at === "top-left" || at === "bottom-left";
  const x = isLeft ? box.x + TEXT_INSET.x : centreOf(box)[0];
  const total = heights.reduce((sum, height) => sum + height, 0);
  const top = topOf(at, box, total);
  const ys = heights.map((height, i) => {
    const above = heights.slice(0, i).reduce((sum, one) => sum + one, 0);
    return top + above + height / 2;
  });
  return { x, ys, anchor: isLeft ? "start" : "middle" };
}

/** Text that reads from the bottom to the top: the box it is placed in, and the turn around the centre. */
export function turnedText(box: Box): { box: Box; transform: string } {
  const [x, y] = centreOf(box);
  return {
    box: { x: x - box.h / 2, y: y - box.w / 2, w: box.h, h: box.w },
    transform: `rotate(-90 ${String(x)} ${String(y)})`,
  };
}

/** Where the text of a shape is: the name of a bar is where no other bar crosses it. */
export function textBoxOf(shape: DiagramShape, tree: ShapeTree): Box {
  const grid = tree.shapes.get(shape.parent ?? "");
  if (shape.role !== "bar" || grid?.role !== "grid") return shape;
  return arrangeGrid(grid, grid.grid).names.get(shape.id) ?? shape;
}

/** The point at this distance from `from` on the way to `to`. */
function towards(from: Point, to: Point, distance: number): Point {
  const part = distance / Math.hypot(to[0] - from[0], to[1] - from[1]);
  return [
    from[0] + (to[0] - from[0]) * part,
    from[1] + (to[1] - from[1]) * part,
  ];
}

/** A corner between two stretches: an arc of the radius, or of half the shorter stretch if that is less. */
function cornerPath(
  [before, corner, after]: [Point, Point, Point],
  radius: number,
): string {
  const [x, y] = corner;
  const lengths = [before, after].map((p) => Math.hypot(p[0] - x, p[1] - y));
  const r = Math.min(radius, ...lengths.map((length) => length / 2));
  const turn =
    (x - before[0]) * (after[1] - y) - (y - before[1]) * (after[0] - x);
  if (r <= 0 || turn === 0) return `L${corner.join(" ")}`;
  const start = towards(corner, before, r);
  const end = towards(corner, after, r);
  const sweep = turn > 0 ? 1 : 0;
  return `L${start.join(" ")} A${[r, r, 0, 0, sweep, ...end].join(" ")}`;
}

/** The path data of a route through its points, with rounded corners if there is a radius. */
export function routePath(points: readonly Point[], radius = 0): string {
  const steps = points.map((point, i) => {
    const [before, after] = [points[i - 1], points[i + 1]];
    if (!before) return `M${point.join(" ")}`;
    if (!after) return `L${point.join(" ")}`;
    return cornerPath([before, point, after], radius);
  });
  return steps.join(" ");
}
