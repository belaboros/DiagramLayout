// The cells of a draw.io model as a tree. What is hidden in draw.io is not in it.
import type { Point } from "@diagram-layout/edge-layouter";
import { numberIn, parseStyle, type Style } from "./style.ts";

export interface Geometry {
  x: number;
  y: number;
  w: number;
  h: number;
  /** x and y are parts of the parent, not units. */
  isRelative: boolean;
  offset: Point;
  /** The bend points of an edge. */
  points: Point[];
}

export interface Cell {
  id: string;
  parent: string;
  kind: "vertex" | "edge" | "layer";
  value: string;
  style: Style;
  source?: string;
  target?: string;
  isVisible: boolean;
  isCollapsed: boolean;
  geometry: Geometry;
}

const numberAt = (element: Element | null, name: string) =>
  numberIn(element?.getAttribute(name)) ?? 0;

const pointOf = (element: Element | null): Point => [
  numberAt(element, "x"),
  numberAt(element, "y"),
];

function geometryOf(cell: Element): Geometry {
  const geometry = cell.querySelector(":scope > mxGeometry");
  const child = (selector: string) =>
    geometry?.querySelector(`:scope > ${selector}`) ?? null;
  const points = child('Array[as="points"]')?.children ?? [];
  const [x, y] = pointOf(geometry);
  return {
    x,
    y,
    w: Math.max(0, numberAt(geometry, "width")),
    h: Math.max(0, numberAt(geometry, "height")),
    isRelative: geometry?.getAttribute("relative") === "1",
    offset: pointOf(child('mxPoint[as="offset"]')),
    points: Array.from(points, pointOf),
  };
}

function kindOf(cell: Element): Cell["kind"] {
  if (cell.getAttribute("edge") === "1") return "edge";
  return cell.getAttribute("vertex") === "1" ? "vertex" : "layer";
}

/** A cell with data of its own is inside an element that has its id and its text as `label`. */
function cellOf(element: Element, index: number): Cell | undefined {
  const isPlain = element.tagName === "mxCell";
  const cell = isPlain ? element : element.querySelector(":scope > mxCell");
  if (!cell) return undefined;
  const value = element.getAttribute(isPlain ? "value" : "label");
  return {
    id: element.getAttribute("id") ?? `cell-${String(index + 1)}`,
    parent: cell.getAttribute("parent") ?? "",
    kind: kindOf(cell),
    value: value ?? "",
    style: parseStyle(cell.getAttribute("style") ?? ""),
    source: cell.getAttribute("source") ?? undefined,
    target: cell.getAttribute("target") ?? undefined,
    isVisible: cell.getAttribute("visible") !== "0",
    isCollapsed: cell.getAttribute("collapsed") === "1",
    geometry: geometryOf(cell),
  };
}

export interface Cells {
  byId: ReadonlyMap<string, Cell>;
  /** In drawing order; "" has the cells without a parent. */
  childrenOf: (id: string) => readonly Cell[];
}

export function readCells(model: Element): Cells {
  const elements = model.querySelector(":scope > root")?.children ?? [];
  const byId = new Map<string, Cell>();
  const children = new Map<string, Cell[]>();
  for (const [index, element] of Array.from(elements).entries()) {
    const cell = cellOf(element, index);
    if (!cell) continue;
    if (byId.has(cell.id))
      throw new Error(`The id "${cell.id}" is used by more than one cell`);
    byId.set(cell.id, cell);
    const siblings = children.get(cell.parent);
    if (siblings) siblings.push(cell);
    else children.set(cell.parent, [cell]);
  }
  return { byId, childrenOf: (id) => children.get(id) ?? [] };
}
