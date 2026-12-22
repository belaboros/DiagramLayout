// Adapted from OntologyTools, apps/ontology-diagram-editor/src/drawio/convert.ts and grid.ts at 9c1f0ad
// (Apache 2.0).
import { arrangeGrid, type GridPlaces } from "../edits/grids.ts";
import type {
  Box,
  DiagramShape,
  GridSizes,
  TextLine,
} from "../model/diagram.ts";
import { crossingOf } from "../model/measures.ts";
import {
  fontStyle,
  lookStyle,
  outlineStyle,
  textPlaceStyle,
  textValue,
  writeStyle,
} from "./styles.ts";
import type { XmlElement } from "../xml/write-xml.ts";

/** The layer that holds everything that isn't in a copied container. */
export const LAYER = "1";

interface Container {
  /** Of its cell. */
  id: string;
  box: Box;
  /** Of a grid: where the names of its bars are. */
  names?: GridPlaces["names"];
}

interface CellInput {
  id: string;
  value: string;
  style: string;
  box: Box;
  container?: Container;
  /** Edges can't be connected to it in draw.io. */
  isDecoration?: boolean;
}

/** A cell with its place in its container. */
function cellOf(input: CellInput): XmlElement {
  const { id, value, style, box, container, isDecoration } = input;
  const attrs = { id, value, style, vertex: 1, parent: container?.id ?? LAYER };
  const geometry = {
    x: box.x - (container?.box.x ?? 0),
    y: box.y - (container?.box.y ?? 0),
    width: box.w,
    height: box.h,
    as: "geometry",
  };
  return {
    tag: "mxCell",
    attrs: isDecoration ? { ...attrs, connectable: 0 } : attrs,
    children: [{ tag: "mxGeometry", attrs: geometry }],
  };
}

const isContainer = ({ role }: DiagramShape) =>
  role === "frame" || role === "grid" || role === "container";

const CONTAINER_STYLE = { container: 1, collapsible: 0, recursiveResize: 0 };

function shapeCell(
  shape: DiagramShape,
  id: string,
  container?: Container,
): XmlElement {
  const { look, lines, textAt, turned } = shape;
  const { base, style } = outlineStyle(shape);
  const all = {
    ...(isContainer(shape) ? CONTAINER_STYLE : {}),
    ...textPlaceStyle(textAt, shape, container?.names?.get(shape.id)),
    ...fontStyle(lines),
    ...style,
    ...lookStyle(look),
    horizontal: turned ? 0 : undefined,
  };
  return cellOf({
    id,
    value: textValue(lines),
    style: writeStyle(all, base),
    box: shape,
    container,
  });
}

/** The names of the two classes of a grid, and its dots. */
function gridDetails(
  grid: GridSizes,
  places: GridPlaces,
  container: Container,
): XmlElement[] {
  const nameCell = (axis: "columns" | "rows", line: TextLine) => {
    const box = places.classNames[axis];
    const style = {
      ...textPlaceStyle("middle", box),
      ...fontStyle([line]),
      fillColor: "none",
      strokeColor: "none",
      horizontal: axis === "rows" ? 0 : undefined,
    };
    return cellOf({
      id: `${container.id}-${axis}`,
      value: line.text,
      style: writeStyle(style, "text"),
      box,
      container,
      isDecoration: true,
    });
  };
  const { classNames, dots } = grid;
  const dotCells = dots?.at.flatMap(({ column, row }, i) => {
    const [across, down] = [places.boxes.get(column), places.boxes.get(row)];
    if (!across || !down) return [];
    const { radius, look } = dots;
    const [x, y] = crossingOf(across, down);
    const size = 2 * radius;
    const cell = cellOf({
      id: `${container.id}-dot${String(i + 1)}`,
      value: "",
      style: writeStyle({ html: 0, ...lookStyle(look) }, "ellipse"),
      box: { x: x - radius, y: y - radius, w: size, h: size },
      container,
      isDecoration: true,
    });
    return [cell];
  });
  return [
    ...(classNames
      ? [
          nameCell("columns", classNames.columns),
          nameCell("rows", classNames.rows),
        ]
      : []),
    ...(dotCells ?? []),
  ];
}

export interface ShapeCells {
  /** The id of the cell of each shape, by the id of the shape. */
  ids: ReadonlyMap<string, string>;
  behind: XmlElement[];
  front: XmlElement[];
}

/** The cells of shapes in drawing order. A shape in a copied container becomes a child of its cell. */
export function shapeCells(
  behind: readonly (readonly DiagramShape[])[],
  front: readonly DiagramShape[],
): ShapeCells {
  const containers = new Map<string, Container>();
  const ids = new Map<string, string>();
  const write = (shape: DiagramShape): XmlElement => {
    const id = `n${String(ids.size + 1)}`;
    ids.set(shape.id, id);
    return shapeCell(shape, id, containers.get(shape.parent ?? ""));
  };
  const writeGroup = (group: readonly DiagramShape[]): XmlElement[] => {
    const [first, ...parts] = group;
    if (!first) return [];
    const cell = write(first);
    const container: Container = { id: ids.get(first.id) ?? LAYER, box: first };
    containers.set(first.id, container);
    if (first.role !== "grid") return [cell];
    const places = arrangeGrid(first, first.grid);
    container.names = places.names;
    const details = gridDetails(first.grid, places, container);
    return [cell, ...parts.map(write), ...details];
  };
  return { ids, behind: behind.flatMap(writeGroup), front: front.map(write) };
}
