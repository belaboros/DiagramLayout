// The style of a draw.io cell, such as `ellipse;fillColor=#ffffff;`. Colours, fonts and numbers go into the page
// as they are, so only values that are certainly harmless are accepted (AC-34).

export interface Style {
  /** The names without a value, such as `ellipse`. */
  names: ReadonlySet<string>;
  values: ReadonlyMap<string, string>;
}

export function parseStyle(text: string): Style {
  const names = new Set<string>();
  const values = new Map<string, string>();
  for (const part of text.split(";")) {
    const at = part.indexOf("=");
    if (at > 0) values.set(part.slice(0, at).trim(), part.slice(at + 1).trim());
    else if (part.trim()) names.add(part.trim());
  }
  return { names, values };
}

/** Undefined for everything that isn't a finite number. */
export function numberIn(text: string | null | undefined): number | undefined {
  if (!text?.trim()) return undefined;
  const value = Number(text);
  return Number.isFinite(value) ? value : undefined;
}

export const numberOf = ({ values }: Style, key: string) =>
  numberIn(values.get(key));

/** Whether a key with the values 0 and 1 is on. */
export const isOn = ({ values }: Style, key: string) => values.get(key) === "1";

const HEX_COLOR = /^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i;
const COLOR_NAME = /^[a-z]{3,30}$/i;
const RGB_COLOR = /^rgba?\([\d\s.,%/]{1,60}\)$/i;
/** They look like names of colours, but mean a colour from elsewhere. */
const NO_COLORS = new Set(
  "default,inherit,initial,unset,revert,currentcolor".split(","),
);
const LIGHT_DARK = "light-dark(";

/** The first of the two colours in `light-dark(a, b)`; it may have commas inside brackets. */
function lightOf(color: string): string {
  if (!color.startsWith(LIGHT_DARK)) return color;
  const both = color.slice(LIGHT_DARK.length);
  const bracket = both.indexOf("(");
  const comma = both.indexOf(",");
  const isFunction = bracket !== -1 && bracket < comma;
  return both.slice(0, isFunction ? both.indexOf(")") + 1 : comma).trim();
}

/** A colour from the allow-list; undefined for everything else. */
export function safeColor(text: string | undefined): string | undefined {
  const color = lightOf(text?.trim() ?? "");
  const isSafe = [HEX_COLOR, COLOR_NAME, RGB_COLOR].some((one) =>
    one.test(color),
  );
  return isSafe && !NO_COLORS.has(color.toLowerCase()) ? color : undefined;
}

/** A colour of the style, or the default if it isn't set or not allowed; undefined for `none`. */
export function colorOf(
  { values }: Style,
  key: string,
  byDefault?: string,
): string | undefined {
  const value = values.get(key);
  return value === "none" ? undefined : (safeColor(value) ?? byDefault);
}

const FAMILY = /^[\p{L}\d\s,'"_-]{1,200}$/u;
const MAX_FONT_SIZE = 1000;

export const safeFamily = (text: string | undefined) =>
  text !== undefined && FAMILY.test(text) ? text : undefined;

export const safeFontSize = (size: number | undefined) =>
  size !== undefined && size > 0 && size <= MAX_FONT_SIZE ? size : undefined;

export function strokeWidthOf(style: Style): number {
  const width = numberOf(style, "strokeWidth");
  return width !== undefined && width >= 0 ? width : 1;
}

const DEFAULT_DASH = [3, 3];

/** The pattern counts in widths of the line, unless `fixDash` is on. */
export function dashOf(style: Style): { dash?: number[] } {
  if (!isOn(style, "dashed")) return {};
  const parts = (style.values.get("dashPattern") ?? "")
    .split(/\s+/)
    .map(numberIn)
    .filter((length) => length !== undefined);
  const isUsable =
    parts.every((length) => length >= 0) && parts.some((length) => length > 0);
  const unit = isOn(style, "fixDash") ? 1 : strokeWidthOf(style);
  return {
    dash: (isUsable ? parts : DEFAULT_DASH).map((length) => length * unit),
  };
}
