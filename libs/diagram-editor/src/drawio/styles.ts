// The looks of the diagram as styles of draw.io, so that a copy looks as in the editor.
// Adapted from OntologyTools, apps/ontology-diagram-editor/src/drawio/styles.ts at 9c1f0ad (Apache 2.0).
import type {
  Arrowhead,
  Box,
  DiagramShape,
  EdgeLook,
  ShapeLook,
  TextLine,
  TextPosition,
} from "../model/diagram.ts";
import { arrowSize, LABEL_BACKGROUND, TEXT_INSET } from "../model/measures.ts";

/** Keys that are left out have their default in draw.io. */
export type Style = Record<string, string | number | undefined>;

/** `base` is a name without a value, such as `ellipse`. A value can't end its key and start another one. */
export function writeStyle(style: Style, base?: string): string {
  const pairs = Object.entries(style).flatMap(([key, value]) =>
    value === undefined
      ? []
      : [`${key}=${String(value).replaceAll(/[;=]/g, "")};`],
  );
  return (base === undefined ? "" : `${base};`) + pairs.join("");
}

const percent = (share: number | undefined) =>
  share === undefined ? undefined : Math.round(share * 100);

const dashStyle = (dash: readonly number[] | undefined): Style =>
  dash ? { dashed: 1, dashPattern: dash.join(" "), fixDash: 1 } : { dashed: 0 };

export const lookStyle = (look: ShapeLook): Style => ({
  fillColor: look.fill ?? "none",
  strokeColor: look.stroke ?? "none",
  strokeWidth: look.strokeWidth,
  opacity: percent(look.opacity),
  fillOpacity: percent(look.fillOpacity),
  ...dashStyle(look.dash),
});

/** draw.io rounds a corner by half of `arcSize`. */
const roundedBy = (arcSize: number): Style => ({
  rounded: 1,
  absoluteArcSize: 1,
  arcSize,
});

export function outlineStyle({ outline, w, h }: DiagramShape): {
  base?: string;
  style: Style;
} {
  switch (outline.kind) {
    case "ellipse":
      return { base: "ellipse", style: {} };
    case "diamond":
      return { base: "rhombus", style: {} };
    case "pill":
      return { style: roundedBy(Math.min(w, h)) };
    case "rect": {
      const { radius } = outline;
      return { style: radius > 0 ? roundedBy(2 * radius) : { rounded: 0 } };
    }
  }
}

/** A family as draw.io reads it, without the quotes of CSS. */
const familyOf = ({ font }: TextLine) => font.family.replaceAll(/["']/g, "");

/** The font of one line of plain text. More lines are HTML, in which each line has its own. */
export function fontStyle(lines: readonly TextLine[]): Style {
  const [line] = lines;
  if (!line || lines.length > 1) return { html: lines.length > 1 ? 1 : 0 };
  const { font, color } = line;
  return {
    html: 0,
    fontFamily: familyOf(line),
    fontSize: font.size,
    fontStyle: (font.bold ? 1 : 0) + (font.italic ? 2 : 0),
    fontColor: color,
  };
}

const escapeHtml = (text: string) =>
  text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

/** HTML drops spaces at both ends of a line and all but one in a row, except the ones that must not break. */
const keepSpaces = (text: string) => text.replaceAll(/^ | $| (?= )/g, "\u00A0");

function htmlLine(line: TextLine): string {
  const { font, color, text } = line;
  const css = {
    "font-family": familyOf(line),
    "font-size": `${String(font.size)}px`,
    "font-weight": font.bold ? "bold" : "normal",
    "font-style": font.italic ? "italic" : "normal",
    color,
  };
  const rules = Object.entries(css).map(
    ([name, value]) => `${name}:${value.replaceAll(/[;:]/g, "")}`,
  );
  return `<span style="${escapeHtml(rules.join(";"))}">${escapeHtml(keepSpaces(text))}</span>`;
}

/** The value of a cell with these lines; goes with `fontStyle`. */
export function textValue(lines: readonly TextLine[]): string {
  return lines.length > 1
    ? lines.map(htmlLine).join("<br>")
    : (lines[0]?.text ?? "");
}

/** The inset from the border for text that isn't in the middle. */
const PLACES: Record<TextPosition, Style> = {
  middle: { align: "center", verticalAlign: "middle" },
  top: { align: "center", verticalAlign: "top", spacingTop: TEXT_INSET.y },
  "top-left": {
    align: "left",
    verticalAlign: "top",
    spacingLeft: TEXT_INSET.x,
    spacingTop: TEXT_INSET.y,
  },
  "bottom-left": {
    align: "left",
    verticalAlign: "bottom",
    spacingLeft: TEXT_INSET.x,
    spacingBottom: TEXT_INSET.y,
  },
};

/** `name` is the part of a bar that holds its text: draw.io centres text in the box less the spacing. */
export function textPlaceStyle(at: TextPosition, box: Box, name?: Box): Style {
  const beside = name && {
    spacingRight: box.w - name.w,
    spacingBottom: box.h - name.h,
  };
  return { whiteSpace: "nowrap", spacing: 0, ...PLACES[at], ...beside };
}

const ARROWS: Record<Arrowhead, [name: string, isFilled: 0 | 1]> = {
  none: ["none", 0],
  arrow: ["open", 0],
  triangle: ["block", 1],
  diamond: ["diamond", 1],
  circle: ["oval", 1],
  "hollow-triangle": ["block", 0],
  "hollow-diamond": ["diamond", 0],
  "hollow-circle": ["oval", 0],
};

/** For edges, draw.io uses half of `arcSize` as the radius. */
const bendStyle = ({ bendRadius = 0 }: EdgeLook): Style =>
  bendRadius > 0 ? { rounded: 1, arcSize: 2 * bendRadius } : { rounded: 0 };

export function edgeStyle(look: EdgeLook): Style {
  const [start, end] = [ARROWS[look.start], ARROWS[look.end]];
  const size = arrowSize(look);
  return {
    edgeStyle: "none",
    ...bendStyle(look),
    html: 0,
    strokeColor: look.stroke,
    strokeWidth: look.strokeWidth,
    startArrow: start[0],
    startFill: start[1],
    startSize: size,
    endArrow: end[0],
    endFill: end[1],
    endSize: size,
    ...dashStyle(look.dash),
  };
}

export const edgeLabelStyle = (lines: readonly TextLine[]): Style => ({
  ...fontStyle(lines),
  align: "center",
  verticalAlign: "middle",
  labelBackgroundColor: LABEL_BACKGROUND,
});
