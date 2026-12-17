// A draw.io vertex to a shape of the neutral diagram (FR-13).
import type {
  Box,
  DiagramShape,
  ShapeLook,
  TextPosition,
} from "@diagram-layout/diagram-editor";
import type { Outline } from "@diagram-layout/edge-layouter";
import type { Cell } from "./cells.ts";
import {
  colorOf,
  dashOf,
  isOn,
  numberOf,
  strokeWidthOf,
  type Style,
} from "./style.ts";
import { linesOf } from "./text.ts";

const FONT_SIZE = 12;
/** In percent of the shorter side, and in units if `absoluteArcSize` is on. */
const ARC_SIZE = { relative: 15, absolute: 20 };

const PLAIN: ReadonlySet<string> = new Set(["", "rectangle", "rect", "label"]);

/** "" for a style that doesn't name a shape: a rectangle. */
function shapeName({ names, values }: Style): string {
  const named = ["ellipse", "rhombus", "swimlane", "text", "group"].find(
    (name) => names.has(name),
  );
  return values.get("shape") ?? named ?? "";
}

function roundedOutline(style: Style, { w, h }: Box): Outline {
  const half = Math.min(w, h) / 2;
  const size = numberOf(style, "arcSize");
  const radius = isOn(style, "absoluteArcSize")
    ? (size ?? ARC_SIZE.absolute) / 2
    : (half * 2 * (size ?? ARC_SIZE.relative)) / 100;
  if (half > 0 && radius >= half) return { kind: "pill" };
  return { kind: "rect", radius: Math.max(0, Math.min(half, radius)) };
}

/** Shapes that aren't listed in FR-13 are plain boxes. */
function outlineOf(style: Style, box: Box): Outline {
  const name = shapeName(style);
  if (name === "ellipse") return { kind: "ellipse" };
  if (name === "rhombus") return { kind: "diamond" };
  const canBeRounded = PLAIN.has(name) || name === "swimlane";
  return canBeRounded && isOn(style, "rounded")
    ? roundedOutline(style, box)
    : { kind: "rect", radius: 0 };
}

function shareOf<Key extends string>(
  style: Style,
  key: Key,
): Partial<Record<Key, number>> {
  const percent = numberOf(style, key);
  if (percent === undefined || percent >= 100) return {};
  return { [key]: Math.max(0, percent) / 100 } as Partial<Record<Key, number>>;
}

function lookOf(style: Style): ShapeLook {
  const isBare = ["text", "group"].includes(shapeName(style));
  const fill = colorOf(style, "fillColor", isBare ? undefined : "#ffffff");
  const stroke = colorOf(style, "strokeColor", isBare ? undefined : "#000000");
  return {
    ...(fill === undefined ? {} : { fill }),
    ...(stroke === undefined ? {} : { stroke }),
    strokeWidth: strokeWidthOf(style),
    ...shareOf(style, "opacity"),
    ...shareOf(style, "fillOpacity"),
    ...dashOf(style),
  };
}

/** The nearest place that the editor knows. The title of a swimlane is always at its top. */
function textPlaceOf(style: Style): TextPosition {
  const { values } = style;
  const name = shapeName(style);
  const align = values.get("align") ?? (name === "text" ? "left" : "center");
  const vertical =
    values.get("verticalAlign") ?? (name === "text" ? "top" : "middle");
  if (name === "swimlane" || vertical === "top")
    return align === "left" ? "top-left" : "top";
  return vertical === "bottom" && align === "left" ? "bottom-left" : "middle";
}

const isContainer = (style: Style) =>
  isOn(style, "container") || ["swimlane", "group"].includes(shapeName(style));

export function shapeOf(
  { id, value, style }: Cell,
  box: Box,
  parent: string | undefined,
): DiagramShape {
  return {
    id,
    ...(parent === undefined ? {} : { parent }),
    role: isContainer(style) ? "container" : "shape",
    ...box,
    outline: outlineOf(style, box),
    look: lookOf(style),
    lines: linesOf(value, style, {
      size: FONT_SIZE,
      // The title of a swimlane.
      bold: shapeName(style) === "swimlane",
    }),
    textAt: textPlaceOf(style),
    ...(style.values.get("horizontal") === "0" ? { turned: true } : {}),
  };
}
