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

/** A colour the host can set through a CSS custom property; today's colour is the fallback (FR-23). */
const themed = (name: string, fallback: string) =>
  `var(--de-${name}, ${fallback})`;

/** The editor's own colours on the canvas, as CSS values: set them in the `style` attribute, not as an SVG attribute. */
export const PAINT = {
  minorLine: themed("grid-minor", CANVAS.minorLine),
  majorLine: themed("grid-major", CANVAS.majorLine),
  selection: themed("selection", CANVAS.selection),
  handleFill: themed("handle-fill", CANVAS.handleFill),
  rubberband: themed("rubberband", CANVAS.rubberband),
  guide: themed("guide", CANVAS.guide),
} as const;

/** The custom properties of the canvas, for the documentation and its test. */
export const CANVAS_PROPERTIES: readonly string[] = Object.values(PAINT).map(
  (value) => /--de-[\w-]+/.exec(value)?.[0] ?? value,
);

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
