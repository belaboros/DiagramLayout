// A page of a draw.io file to a diagram, with messages about what can't be shown.
import type {
  Box,
  Diagram,
  DiagramShape,
} from "@diagram-layout/diagram-editor";
import type { Point } from "@diagram-layout/edge-layouter";
import { readCells, type Cell, type Cells } from "./cells.ts";
import { edgeOf } from "./edge.ts";
import { shapeOf } from "./shape.ts";

export interface DrawioDiagram {
  diagram: Diagram;
  messages: string[];
}

interface Found {
  shapes: DiagramShape[];
  edges: { cell: Cell; origin: Point }[];
  /** By the id of a vertex: the shape that its edges are drawn to, or undefined if draw.io hides it. */
  terminals: Map<string, DiagramShape | undefined>;
}

/** The shape that the cells are in, if any, and whether draw.io hides them. */
interface Surroundings {
  shape?: DiagramShape;
  isHidden: boolean;
}

function boxOf({ geometry }: Cell, parent: DiagramShape | undefined): Box {
  const { x, y, w, h, isRelative, offset } = geometry;
  const [left, top] = parent ? [parent.x, parent.y] : [0, 0];
  if (!isRelative) return { x: left + x, y: top + y, w, h };
  return {
    x: left + x * (parent?.w ?? 0) + offset[0],
    y: top + y * (parent?.h ?? 0) + offset[1],
    w,
    h,
  };
}

/** Goes down from the cells without a parent, so cells that are in each other are never reached. */
function collect(cells: Cells): Found {
  const found: Found = { shapes: [], edges: [], terminals: new Map() };
  const visit = (cell: Cell, { shape: parent, isHidden }: Surroundings) => {
    const isShown = cell.isVisible && !isHidden;
    let shape = parent;
    if (cell.kind === "edge") {
      const origin: Point = parent ? [parent.x, parent.y] : [0, 0];
      if (isShown) found.edges.push({ cell, origin });
      // The cells in an edge are its labels.
      return;
    }
    if (cell.kind === "vertex") {
      if (isShown) {
        shape = shapeOf(cell, boxOf(cell, parent), parent?.id);
        found.shapes.push(shape);
      }
      found.terminals.set(cell.id, shape);
    }
    for (const child of cells.childrenOf(cell.id))
      visit(child, { shape, isHidden: !isShown || cell.isCollapsed });
  };
  for (const cell of cells.childrenOf("")) visit(cell, { isHidden: false });
  return found;
}

const contains = (outer: Box, inner: Box) =>
  inner.x >= outer.x &&
  inner.y >= outer.y &&
  inner.x + inner.w <= outer.x + outer.w &&
  inner.y + inner.h <= outer.y + outer.h;

/**
 * The editor draws only containers behind the edges. A shape with others in it, or lying on it, would hide
 * the edges between them.
 */
function withContainers(shapes: readonly DiagramShape[]): DiagramShape[] {
  const parents = new Set(shapes.map(({ parent }) => parent));
  return shapes.map((shape, i) => {
    const isBackground =
      shape.role === "shape" &&
      (parents.has(shape.id) ||
        shapes.slice(i + 1).some((other) => contains(shape, other)));
    return isBackground ? { ...shape, role: "container" } : shape;
  });
}

const looseMessage = (count: number) =>
  count === 1
    ? "1 edge was left out, because it isn't attached to a shape at both ends"
    : `${String(count)} edges were left out, because they aren't attached to a shape at both ends`;

const labelMessage = (count: number) => {
  const labels = count === 1 ? "1 label was" : `${String(count)} labels were`;
  return `${labels} left out, because an edge can show only one`;
};

/** The diagram of an `mxGraphModel`. Fails with the reason if it can't be shown. */
export function importPage(model: Element): DrawioDiagram {
  const cells = readCells(model);
  const { shapes, edges, terminals } = collect(cells);
  let [loose, labelsLeftOut] = [0, 0];
  const read = edges.flatMap(({ cell, origin }) => {
    const { source = "", target = "" } = cell;
    if (!terminals.has(source) || !terminals.has(target)) {
      loose += 1;
      return [];
    }
    const [from, to] = [terminals.get(source), terminals.get(target)];
    // As in draw.io, an edge is hidden with its shape, and inside a collapsed container.
    if (!from || !to || (from === to && source !== target)) return [];
    const labels = cells.childrenOf(cell.id).filter((one) => one.isVisible);
    const result = edgeOf(cell, labels, [from, to], origin);
    labelsLeftOut += result.labelsLeftOut;
    return [result.edge];
  });
  return {
    diagram: { shapes: withContainers(shapes), edges: read },
    messages: [
      ...(loose > 0 ? [looseMessage(loose)] : []),
      ...(labelsLeftOut > 0 ? [labelMessage(labelsLeftOut)] : []),
    ],
  };
}
