// "Export SVG" (spec 0006): the whole diagram as the canvas draws it, without the editor's marks, as a standalone
// SVG file (ADR-1012). Adapted from OntologyTools, apps/ontology-diagram-editor/src/ui/diagram/export.ts at
// 9c1f0ad (Apache 2.0): the canvas is not cloned, the same pure functions draw it again.
import { arrangeGrid } from "../edits/grids.ts";
import { labelPosition } from "../edits/labels.ts";
import type {
  Box,
  Diagram,
  DiagramEdge,
  DiagramShape,
  TextLine,
  TextPosition,
} from "../model/diagram.ts";
import { drawingOrder } from "../model/drawing-order.ts";
import { crossingOf, LABEL_BACKGROUND } from "../model/measures.ts";
import { treeOf, type ShapeTree } from "../model/tree.ts";
import { markersFor, type Marker, type Markers } from "../view/arrowheads.ts";
import {
  outlineOf,
  routePath,
  textBoxOf,
  textPlaces,
  turnedText,
} from "../view/drawn.ts";
import { edgeAttrs, shapeAttrs, textAttrs } from "../view/look.ts";
import { contentBounds } from "../view/viewport.ts";
import { writeXml, type XmlElement } from "../xml/write-xml.ts";

/** Around the content, in diagram units. */
const MARGIN = 20;
/** Starts the ids of the markers; the file has no other ids. */
const PREFIX = "diagram-export";
const DECLARATION = '<?xml version="1.0" encoding="UTF-8"?>\n';

type Attrs = Readonly<Record<string, string | number | undefined>>;

/** An element without the attributes that are absent, as the canvas leaves them out. */
function element(
  tag: string,
  attrs: Attrs,
  children: readonly XmlElement[] = [],
  text?: string,
): XmlElement {
  const present = Object.entries(attrs).filter(
    (entry): entry is [string, string | number] => entry[1] !== undefined,
  );
  return { tag, attrs: Object.fromEntries(present), children, text };
}

function textLines(
  lines: readonly TextLine[],
  box: Box,
  at: TextPosition,
  halo?: string,
): XmlElement[] {
  const { x, ys, anchor } = textPlaces(lines, box, at);
  return lines.map((line, i) =>
    element(
      "text",
      {
        x,
        y: ys[i],
        "text-anchor": anchor,
        "dominant-baseline": "central",
        stroke: halo,
        "stroke-width": halo && 4,
        "paint-order": halo && "stroke",
        ...textAttrs(line),
      },
      [],
      line.text,
    ),
  );
}

function turnedLines(
  lines: readonly TextLine[],
  box: Box,
  at: TextPosition,
): XmlElement {
  const turned = turnedText(box);
  return element(
    "g",
    { transform: turned.transform },
    textLines(lines, turned.box, at),
  );
}

function shapeElement(shape: DiagramShape, tree: ShapeTree): XmlElement {
  const outline = outlineOf(shape);
  const box = textBoxOf(shape, tree);
  const text = shape.turned
    ? [turnedLines(shape.lines, box, shape.textAt)]
    : textLines(shape.lines, box, shape.textAt);
  return element("g", { class: `shape ${shape.role}`, "data-id": shape.id }, [
    element(outline.tag, { ...outline.attrs, ...shapeAttrs(shape.look) }),
    ...text,
  ]);
}

function dotElements(shape: DiagramShape, tree: ShapeTree): XmlElement[] {
  if (shape.role !== "grid" || !shape.grid.dots) return [];
  const { radius, look, at } = shape.grid.dots;
  return at.flatMap(({ column, row }) => {
    const [across, down] = [tree.shapes.get(column), tree.shapes.get(row)];
    if (!across || !down) return [];
    const [cx, cy] = crossingOf(across, down);
    const attrs = { class: "grid-dot", cx, cy, r: radius };
    return [element("circle", { ...attrs, ...shapeAttrs(look) })];
  });
}

/** The names of the two classes of a grid and its dots; nothing for other shapes. */
function gridDetails(shape: DiagramShape, tree: ShapeTree): XmlElement[] {
  if (shape.role !== "grid") return [];
  const { classNames } = shape.grid;
  const places = arrangeGrid(shape, shape.grid).classNames;
  const names = classNames
    ? [
        ...textLines([classNames.columns], places.columns, "middle"),
        turnedLines([classNames.rows], places.rows, "middle"),
      ]
    : [];
  const children = [...names, ...dotElements(shape, tree)];
  return [element("g", { class: "grid-details" }, children)];
}

function edgeElement(edge: DiagramEdge, urlOf: Markers["urlOf"]): XmlElement {
  const { points, look, label } = edge;
  const route = element("path", {
    class: "route",
    d: routePath(points, look.bendRadius),
    "marker-start": urlOf(look.start, look),
    "marker-end": urlOf(look.end, look),
    ...edgeAttrs(look),
  });
  const [x, y] = labelPosition(edge);
  const box = { x, y, w: 0, h: 0 };
  const labelled = label
    ? [
        element(
          "g",
          { class: "edge-label" },
          textLines(label.lines, box, "middle", LABEL_BACKGROUND),
        ),
      ]
    : [];
  return element("g", { class: "edge", "data-id": edge.id }, [
    route,
    ...labelled,
  ]);
}

function markerElement(marker: Marker): XmlElement {
  const { id, path, size, strokeWidth, fill, stroke } = marker;
  const attrs = {
    id,
    viewBox: "0 0 10 10",
    refX: "10",
    refY: "5",
    markerWidth: size,
    markerHeight: size,
    markerUnits: "userSpaceOnUse",
    orient: "auto-start-reverse",
    overflow: "visible",
  };
  const drawn = element("path", {
    d: path,
    fill,
    stroke,
    "stroke-width": strokeWidth,
    "stroke-linejoin": "round",
  });
  return element("marker", attrs, [drawn]);
}

function rootAttrs(diagram: Diagram): Attrs {
  const { x, y, w, h } = contentBounds(diagram);
  const [width, height] = [w + 2 * MARGIN, h + 2 * MARGIN];
  const box = [x - MARGIN, y - MARGIN, width, height];
  return {
    xmlns: "http://www.w3.org/2000/svg",
    viewBox: box.map(String).join(" "),
    width,
    height,
  };
}

/** The whole diagram as an SVG file, framed by its content and a margin of 20, at 1 unit = 1 px. */
export function toSvg(diagram: Diagram): string {
  const { shapes, edges } = diagram;
  const tree = treeOf(shapes);
  const { behind, front } = drawingOrder(shapes);
  const markers = markersFor(
    edges.map(({ look }) => look),
    PREFIX,
  );
  const children = [
    element("defs", {}, markers.list.map(markerElement)),
    ...behind.flatMap((group) => [
      ...group.map((shape) => shapeElement(shape, tree)),
      ...(group[0] ? gridDetails(group[0], tree) : []),
    ]),
    ...edges.map((edge) => edgeElement(edge, markers.urlOf)),
    ...front.map((shape) => shapeElement(shape, tree)),
  ];
  return DECLARATION + writeXml(element("svg", rootAttrs(diagram), children));
}
