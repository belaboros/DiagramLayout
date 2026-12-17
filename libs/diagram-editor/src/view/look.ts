// From the looks of the diagram to SVG attributes, and the look of the editor itself.
// Adapted from OntologyTools, apps/ontology-diagram-editor/src/ui/diagram/style.ts at 9c1f0ad (Apache 2.0).
import type { EdgeLook, ShapeLook, TextLine } from "../model/diagram.ts";

/** The editor's own marks and their sizes in screen pixels. */
export const CANVAS = {
  gridStep: 10,
  minorLine: "#ececec",
  majorLine: "#dcdcdc",
  selection: "#2563eb",
  selectionWidth: 2.5,
  handleFill: "#ffffff",
  rubberband: "#3399ff",
  guide: "#0d6efd",
  hairline: 1,
  /** Width of the band around an edge that takes presses. */
  edgeBand: 10,
} as const;

const strokeAttrs = ({
  stroke,
  strokeWidth,
  dash,
}: Pick<ShapeLook, "stroke" | "strokeWidth" | "dash">) => ({
  stroke: stroke ?? "none",
  "stroke-width": strokeWidth,
  "stroke-dasharray": dash?.join(" "),
});

export const shapeAttrs = (look: ShapeLook) => ({
  ...strokeAttrs(look),
  fill: look.fill ?? "none",
  opacity: look.opacity,
  "fill-opacity": look.fillOpacity,
});

export const edgeAttrs = (look: EdgeLook) => ({
  ...strokeAttrs(look),
  fill: "none",
});

export const textAttrs = ({ font, color }: TextLine) => ({
  fill: color,
  "font-family": font.family,
  "font-size": font.size,
  "font-weight": font.bold ? "bold" : undefined,
  "font-style": font.italic ? "italic" : undefined,
});
