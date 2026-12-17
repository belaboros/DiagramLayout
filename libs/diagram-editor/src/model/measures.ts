// Places and sizes that the view and the copy for draw.io have in common.
import type { Point } from "@diagram-layout/edge-layouter";
import type { Box, EdgeLook } from "./diagram.ts";

/** Between the border of a shape and text that isn't in its middle. */
export const TEXT_INSET = { x: 14, y: 6 } as const;

/** Behind the label of an edge, to keep it readable on a line. */
export const LABEL_BACKGROUND = "#ffffff";

/** Length of an arrowhead; longer on thick lines. */
export const arrowSize = ({ strokeWidth }: Pick<EdgeLook, "strokeWidth">) =>
  Math.max(9, 4 * strokeWidth);

export const centreOf = ({ x, y, w, h }: Box): Point => [x + w / 2, y + h / 2];

/** Where a column and a row of a grid cross. */
export const crossingOf = (column: Box, row: Box): Point => [
  centreOf(column)[0],
  centreOf(row)[1],
];
