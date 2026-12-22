// Adapted from OntologyTools, apps/ontology-diagram-editor/src/drawio/convert.ts at 9c1f0ad (Apache 2.0).
import type { Point } from "@diagram-layout/edge-layouter";
import type { Box, DiagramEdge, EdgeLabel } from "../model/diagram.ts";
import { LAYER } from "./shape-cells.ts";
import {
  edgeLabelStyle,
  edgeStyle,
  textValue,
  writeStyle,
  type Style,
} from "./styles.ts";
import type { XmlElement } from "../xml/write-xml.ts";

/** A shape an edge is connected to: its cell and its box. */
export interface Terminal {
  id: string;
  box: Box;
}

const PRECISION = 1e6;
const share = (value: number, start: number, size: number) =>
  size > 0 ? Math.round(((value - start) / size) * PRECISION) / PRECISION : 0.5;

/** A fixed connection point: the place of the point in the box, 0 to 1. */
function fixedEnd(
  name: "exit" | "entry",
  [x, y]: Point,
  { box }: Terminal,
): Style {
  return {
    [`${name}X`]: share(x, box.x, box.w),
    [`${name}Y`]: share(y, box.y, box.h),
    [`${name}Perimeter`]: 0,
  };
}

/** draw.io ignores this key. Read back, it tells automatic ends from the ones that the user placed. */
function automaticEnds({ placed }: DiagramEdge): Style {
  const ends = (["source", "target"] as const).filter((end) => !placed?.[end]);
  return { dlAuto: ends.join(",") || undefined };
}

function labelCell(edgeId: string, { lines, dx, dy }: EdgeLabel): XmlElement {
  const offset = { tag: "mxPoint", attrs: { x: dx, y: dy, as: "offset" } };
  return {
    tag: "mxCell",
    attrs: {
      id: `${edgeId}-label`,
      value: textValue(lines),
      style: writeStyle(edgeLabelStyle(lines), "edgeLabel"),
      vertex: 1,
      connectable: 0,
      parent: edgeId,
    },
    children: [
      {
        tag: "mxGeometry",
        attrs: { relative: 1, as: "geometry" },
        children: [offset],
      },
    ],
  };
}

/**
 * The cell of an edge, and one for its label. All ends are fixed, also the automatic ones, so that draw.io
 * draws the same line.
 */
export function edgeCells(
  edge: DiagramEdge,
  id: string,
  source: Terminal,
  target: Terminal,
): XmlElement[] {
  const { points, look, label } = edge;
  const [start, ...bends] = points;
  const end = bends.pop();
  if (!start || !end) return [];
  const style = {
    ...edgeStyle(look),
    ...fixedEnd("exit", start, source),
    ...fixedEnd("entry", end, target),
    ...automaticEnds(edge),
  };
  const bendPoints = {
    tag: "Array",
    attrs: { as: "points" },
    children: bends.map(([x, y]) => ({ tag: "mxPoint", attrs: { x, y } })),
  };
  const cell = {
    tag: "mxCell",
    attrs: {
      id,
      style: writeStyle(style),
      edge: 1,
      parent: LAYER,
      source: source.id,
      target: target.id,
    },
    children: [
      {
        tag: "mxGeometry",
        attrs: { relative: 1, as: "geometry" },
        children: bends.length > 0 ? [bendPoints] : [],
      },
    ],
  };
  return label ? [cell, labelCell(id, label)] : [cell];
}
