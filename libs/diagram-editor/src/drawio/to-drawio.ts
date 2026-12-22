// "Copy for Draw.io" (FR-27): the diagram, or a part of it, as the XML that draw.io pastes.
// Adapted from OntologyTools, apps/ontology-diagram-editor/src/drawio/convert.ts at 9c1f0ad (Apache 2.0).
import type { Diagram, DiagramShape } from "../model/diagram.ts";
import { drawingOrder } from "../model/drawing-order.ts";
import { edgeCells, type Terminal } from "./edge-cells.ts";
import { LAYER, shapeCells } from "./shape-cells.ts";
import { writeXml } from "../xml/write-xml.ts";

export interface DrawioCopy {
  xml: string;
  /** How many were written. Bars and headings count, the dots and class names of a grid don't. */
  shapes: number;
  edges: number;
}

/** The shapes with these ids; a grid only makes sense with its bars and headings. */
function selectedFrom(
  shapes: readonly DiagramShape[],
  ids: readonly string[],
): DiagramShape[] {
  const selected = new Set(ids);
  const grids = new Set(
    shapes
      .filter(({ id, role }) => role === "grid" && selected.has(id))
      .map(({ id }) => id),
  );
  const isPart = ({ role, parent }: DiagramShape) =>
    (role === "bar" || role === "heading") && grids.has(parent ?? "");
  return shapes.filter((shape) => selected.has(shape.id) || isPart(shape));
}

/**
 * The shapes with these ids and the edges between them, or the whole diagram without `ids`. Positions stay the
 * same.
 */
export function toDrawio(
  diagram: Diagram,
  ids?: readonly string[],
): DrawioCopy {
  const shapes = ids ? selectedFrom(diagram.shapes, ids) : diagram.shapes;
  const { behind, front } = drawingOrder(shapes);
  const cells = shapeCells(behind, front);
  const terminals = new Map(
    shapes.flatMap((box): [string, Terminal][] => {
      const id = cells.ids.get(box.id);
      return id === undefined ? [] : [[box.id, { id, box }]];
    }),
  );
  const edges = diagram.edges.flatMap((edge) => {
    const source = terminals.get(edge.source);
    const target = terminals.get(edge.target);
    return source && target ? [{ edge, source, target }] : [];
  });
  const children = [
    { tag: "mxCell", attrs: { id: 0 } },
    { tag: "mxCell", attrs: { id: LAYER, parent: 0 } },
    ...cells.behind,
    ...edges.flatMap(({ edge, source, target }, i) =>
      edgeCells(edge, `e${String(i + 1)}`, source, target),
    ),
    ...cells.front,
  ];
  const root = { tag: "root", children };
  return {
    xml: writeXml({ tag: "mxGraphModel", children: [root] }),
    shapes: cells.ids.size,
    edges: edges.length,
  };
}
