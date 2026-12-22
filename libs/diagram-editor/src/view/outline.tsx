import type { Outline } from "@diagram-layout/edge-layouter";
import type { SVGAttributes } from "preact";
import type { Box } from "../model/diagram.ts";
import { outlineOf } from "./drawn.ts";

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
  const drawn = outlineOf(shape);
  switch (drawn.tag) {
    case "ellipse":
      return <ellipse {...drawn.attrs} {...attrs} />;
    case "polygon":
      return <polygon {...drawn.attrs} {...attrs} />;
    default:
      return <rect {...drawn.attrs} {...attrs} />;
  }
}
