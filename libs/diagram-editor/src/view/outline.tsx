import type { Outline } from "@diagram-layout/edge-layouter";
import type { SVGAttributes } from "preact";
import type { Box } from "../model/diagram.ts";
import { centreOf } from "../model/measures.ts";

type Painting = Pick<
  SVGAttributes,
  | "class"
  | "fill"
  | "fill-opacity"
  | "opacity"
  | "pointer-events"
  | "stroke"
  | "stroke-dasharray"
  | "stroke-width"
  | "style"
>;

type OutlineShapeProps = Painting & {
  shape: Box & { outline: Outline };
};

/** The outline of a shape, as edge-layouter computes with it. */
export function OutlineShape({ shape, ...attrs }: Readonly<OutlineShapeProps>) {
  const { x, y, w, h, outline } = shape;
  const [cx, cy] = centreOf(shape);
  switch (outline.kind) {
    case "ellipse":
      return <ellipse cx={cx} cy={cy} rx={w / 2} ry={h / 2} {...attrs} />;
    case "diamond": {
      const corners = [
        [cx, y],
        [x + w, cy],
        [cx, y + h],
        [x, cy],
      ];
      return <polygon points={corners.join(" ")} {...attrs} />;
    }
    default: {
      const radius = outline.kind === "rect" ? outline.radius : Infinity;
      const r = Math.min(radius, w / 2, h / 2);
      return <rect x={x} y={y} width={w} height={h} rx={r} ry={r} {...attrs} />;
    }
  }
}
