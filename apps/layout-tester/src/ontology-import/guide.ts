// The look of ontology diagrams: the design guide "variant-b" of the ontology diagram editor, and a neutral look
// for what the Turtle file doesn't describe.
// Adapted from OntologyTools, apps/ontology-diagram-editor/design-guides/variant-b.yaml at 9c1f0ad (Apache 2.0).
import type {
  Font,
  FrameSizes,
  ShapeLook,
  TextLine,
} from "@diagram-layout/diagram-editor";
import type { Outline } from "@diagram-layout/edge-layouter";
import type { LinkKind, TermKind } from "./ontology.ts";

const MONO =
  '"IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, monospace';
const SANS =
  '"IBM Plex Sans", system-ui, -apple-system, "Segoe UI", sans-serif';
const NAME_FONT: Font = { family: MONO, size: 13, bold: true };
const DETAIL_FONT: Font = { family: SANS, size: 11 };

const GREY = "#8a94a3";
const TEAL = "#0e7490";
const DARK_TEXT = "#1b2330";
const GREY_TEXT = "#5a6574";
const WHITE = "#ffffff";

export type TextStyle = Omit<TextLine, "text">;

/** The look of a shape; the second text style is for the line below the name. */
export interface Style {
  outline: Outline;
  look: ShapeLook;
  text: readonly [TextStyle, TextStyle];
}

export type StyleKind = TermKind | "neutral";

const textStyles = (name: string): Style["text"] => [
  { font: NAME_FONT, color: name },
  { font: DETAIL_FONT, color: GREY_TEXT },
];

const PLAIN_LINE = { stroke: GREY, strokeWidth: 1.5 };
const FRAME_LINE = { stroke: GREY, strokeWidth: 1.6 };
const EXTERNAL_DASH = [5, 4];
const FRAME_OUTLINE: Outline = { kind: "rect", radius: 6 };

export const SHAPE_STYLES: Record<StyleKind, Style> = {
  class: {
    outline: { kind: "rect", radius: 2 },
    look: { fill: "#eef0f3", ...PLAIN_LINE },
    text: textStyles(DARK_TEXT),
  },
  individual: {
    outline: { kind: "pill" },
    look: { fill: "#ddf1f6", ...PLAIN_LINE, stroke: TEAL },
    text: textStyles(DARK_TEXT),
  },
  external: {
    outline: { kind: "rect", radius: 4 },
    look: { fill: WHITE, ...PLAIN_LINE, dash: EXTERNAL_DASH },
    text: textStyles(DARK_TEXT),
  },
  neutral: {
    outline: { kind: "rect", radius: 0 },
    look: { fill: WHITE, ...PLAIN_LINE },
    text: textStyles(DARK_TEXT),
  },
};

/** Of frames and grids, by the kind of the term that is drawn as one. */
export const FRAME_STYLES: Record<StyleKind, Style> = {
  class: {
    outline: FRAME_OUTLINE,
    look: { fill: "#f6f7f9", ...FRAME_LINE },
    text: textStyles(GREY_TEXT),
  },
  individual: {
    outline: FRAME_OUTLINE,
    look: { fill: "#f2fafc", ...FRAME_LINE, stroke: TEAL },
    text: textStyles(TEAL),
  },
  external: {
    outline: FRAME_OUTLINE,
    look: { fill: WHITE, ...FRAME_LINE, dash: EXTERNAL_DASH },
    text: textStyles(DARK_TEXT),
  },
  neutral: {
    outline: FRAME_OUTLINE,
    look: { fill: WHITE, ...FRAME_LINE },
    text: textStyles(DARK_TEXT),
  },
};

/** Of the columns of a grid, and of its rows, which are drawn over them. */
export const BAR_STYLES: Record<"column" | "row" | "neutral", Style> = {
  column: {
    outline: { kind: "rect", radius: 4 },
    look: { fill: "#ddf1f6", ...PLAIN_LINE, stroke: TEAL },
    text: textStyles(TEAL),
  },
  row: {
    outline: { kind: "rect", radius: 4 },
    look: { fill: "#a5d8e4", fillOpacity: 0.75, ...PLAIN_LINE, stroke: TEAL },
    text: textStyles(TEAL),
  },
  neutral: {
    outline: { kind: "rect", radius: 4 },
    look: { fill: WHITE, ...PLAIN_LINE },
    text: textStyles(DARK_TEXT),
  },
};

export const FRAME: Omit<FrameSizes, "minWidth"> = {
  padding: 16,
  labelBand: 40,
  labelSide: "bottom",
  empty: { w: 160, h: 96 },
};

/** A frame is this much wider than its label. */
export const LABEL_MARGIN = 24;

export const GRID = {
  /** Height (top) and width (left) of the strips with the names of the two classes. */
  band: 22,
  className: {
    font: { ...DETAIL_FONT, bold: true },
    color: GREY_TEXT,
  } satisfies TextStyle,
  /** `paddingX`: at both ends of the text. `gap`: to the bars. */
  heading: { paddingX: 12, paddingY: 6, gap: 8 },
  /** Between two bars. */
  gap: 16,
  barFont: NAME_FONT,
  /** Around the name of a bar. */
  name: { paddingX: 12, paddingY: 10 },
  dot: {
    radius: 7,
    look: { fill: TEAL, stroke: WHITE, strokeWidth: 2 } satisfies ShapeLook,
  },
  /** Measured texts are rounded up to this, so that a slightly different font gives the same grid. */
  step: 10,
} as const;

export const EDGE = {
  strokeWidth: 1.6,
  font: { family: MONO, size: 11.5 } satisfies Font,
  /** Of an edge that the Turtle file doesn't describe; the others have the colour of their source. */
  neutral: GREY,
} as const;

export const DASHES: Partial<Record<LinkKind, readonly number[]>> = {
  type: [4, 3],
};
