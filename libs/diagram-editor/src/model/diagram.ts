// The neutral diagram (ADR-1001): shapes and edges in drawing order, each with its geometry, its final look
// and its text. It is immutable, and every edit returns a new one. It doesn't say where it came from.
import type {
  LayoutEdge,
  LayoutShape,
  Point,
} from "@diagram-layout/edge-layouter";

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Size {
  w: number;
  h: number;
}

export interface Font {
  family: string;
  size: number;
  bold?: boolean;
  italic?: boolean;
}

export interface TextLine {
  text: string;
  font: Font;
  color: string;
}

export interface ShapeLook {
  /** Absent: not filled. */
  fill?: string;
  /** Of the filling and the line, 0 to 1; 1 if absent. The text stays opaque. */
  opacity?: number;
  /** Of the filling alone, besides `opacity`. */
  fillOpacity?: number;
  /** Absent: no line. */
  stroke?: string;
  strokeWidth: number;
  /** Lengths of dashes and gaps; absent: a solid line. */
  dash?: readonly number[];
}

type ClosedArrowhead = "triangle" | "diamond" | "circle";

/** "arrow" is open: two lines. */
export type Arrowhead =
  "none" | "arrow" | ClosedArrowhead | `hollow-${ClosedArrowhead}`;

export interface EdgeLook {
  stroke: string;
  strokeWidth: number;
  dash?: readonly number[];
  start: Arrowhead;
  end: Arrowhead;
  /** Of the rounded corners of the route, less where a stretch is short; absent: sharp corners. */
  bendRadius?: number;
}

export type TextPosition = "middle" | "top" | "top-left" | "bottom-left";

/** The numbers that editing a frame needs. The importer measures its label once. */
export interface FrameSizes {
  /** Between a member and the border, besides the label band. */
  padding: number;
  /** Height of the strip for the label, inside the border. */
  labelBand: number;
  labelSide: "top" | "bottom";
  /** What the label needs. */
  minWidth: number;
  /** The smallest size of a frame without members. */
  empty: Size;
}

/** A heading over all columns or beside all rows of a grid. */
export interface GridHeading {
  id: string;
  /** Height of the one over the columns, width of the one beside the rows. */
  thickness: number;
}

/** Dots where a column and a row belong together. They are part of the drawing, not shapes. */
export interface GridDots {
  radius: number;
  look: ShapeLook;
  at: readonly { column: string; row: string }[];
}

/** What a crossing grid holds, and the numbers that arranging it needs: whole numbers, measured by the importer. */
export interface GridSizes {
  /** Ids of the bars in their order. */
  columns: readonly string[];
  rows: readonly string[];
  headings?: { columns: GridHeading; rows: GridHeading };
  /** The names of the two classes, if they have no headings. */
  classNames?: { columns: TextLine; rows: TextLine };
  dots?: GridDots;
  /** From the border of the grid to its content. */
  insets: { side: number; top: number; bottom: number };
  /** Room for the headings, or for the names of the two classes: above the columns and left of the rows. */
  strips: { top: number; left: number };
  /** Room for the names of the bars: width left of the first column, height above the first row. */
  names: Size;
  /** Between two bars. */
  gap: number;
  min: Size;
}

interface ShapeBase extends Readonly<LayoutShape> {
  /** The id of the frame, grid or container this shape is in. */
  readonly parent?: string;
  readonly look: ShapeLook;
  readonly lines: readonly TextLine[];
  readonly textAt: TextPosition;
  /** The text runs from the bottom to the top. */
  readonly turned?: boolean;
}

/**
 * Members of a frame or grid move with it, and edges between them stay when all edges are laid out. A
 * container only moves its members. Bars and headings have their place from their grid.
 */
export type DiagramShape = ShapeBase &
  (
    | { readonly role: "shape" | "bar" | "heading" | "container" }
    | { readonly role: "frame"; readonly frame: FrameSizes }
    | { readonly role: "grid"; readonly grid: GridSizes }
  );

export interface EdgeLabel {
  lines: readonly TextLine[];
  /** From the middle of the route to the centre of the label. */
  dx: number;
  dy: number;
}

export interface DiagramEdge extends Readonly<LayoutEdge> {
  /** At least two, from source to target. */
  readonly points: readonly Point[];
  /**
   * The corners of `points` come from the router, for example those of a loop over overlapping shapes. They are
   * no bend points, so a later edit may drop them. The edits set it; leave it out for an edge from a file.
   */
  readonly hasRoutedCorners?: boolean;
  readonly look: EdgeLook;
  readonly label?: EdgeLabel;
}

export interface Diagram {
  readonly shapes: readonly DiagramShape[];
  readonly edges: readonly DiagramEdge[];
}
