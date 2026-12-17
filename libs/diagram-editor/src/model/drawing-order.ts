// What is drawn over what: frames, grids and containers are behind the edges, the other shapes in front.
import type { DiagramShape } from "./diagram.ts";
import { treeOf } from "./tree.ts";

export interface DrawingOrder {
  /** Each shape alone, but a grid with its headings, columns and rows after it. */
  behind: DiagramShape[][];
  front: DiagramShape[];
}

/** The ids of the headings, columns and rows of a grid, from back to front; none for other shapes. */
function partsOf(shape: DiagramShape): string[] {
  if (shape.role !== "grid") return [];
  const { columns, rows, headings } = shape.grid;
  const above = headings ? [headings.columns.id, headings.rows.id] : [];
  return [...above, ...columns, ...rows];
}

/** An outer shape is always behind what is in it, also if it is listed later. */
export function drawingOrder(shapes: readonly DiagramShape[]): DrawingOrder {
  const { shapes: byId, ancestorsOf } = treeOf(shapes);
  const depth = ({ id }: DiagramShape) => ancestorsOf(id).length;
  const parts = new Set(shapes.flatMap(partsOf));
  const own = shapes.filter(({ id }) => !parts.has(id));
  const isFront = ({ role }: DiagramShape) =>
    role === "shape" || role === "bar" || role === "heading";
  return {
    behind: own
      .filter((shape) => !isFront(shape))
      .toSorted((a, b) => depth(a) - depth(b))
      .map((shape) => [
        shape,
        ...partsOf(shape).flatMap((id) => byId.get(id) ?? []),
      ]),
    front: own.filter(isFront),
  };
}
