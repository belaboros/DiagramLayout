// The texts of cells as plain lines, each in one font. Markup is parsed but never shown, so nothing in it runs
// or loads.
import type { Font, TextLine } from "@diagram-layout/diagram-editor";
import {
  colorOf,
  isOn,
  numberIn,
  numberOf,
  safeColor,
  safeFamily,
  safeFontSize,
  type Style,
} from "./style.ts";

type Format = Omit<TextLine, "text">;

const BOLD = 1;
const ITALIC = 2;

/** What draw.io takes for a style that doesn't say it. */
interface FontDefaults {
  size: number;
  bold?: boolean;
}

function formatOf(style: Style, byDefault: FontDefaults): Format {
  const flags = numberOf(style, "fontStyle") ?? (byDefault.bold ? BOLD : 0);
  return {
    font: fontWith(
      {
        family: safeFamily(style.values.get("fontFamily")) ?? "Helvetica",
        size: safeFontSize(numberOf(style, "fontSize")) ?? byDefault.size,
      },
      Math.floor(flags / BOLD) % 2 === 1,
      Math.floor(flags / ITALIC) % 2 === 1,
    ),
    color: colorOf(style, "fontColor", "#000000") ?? "none",
  };
}

const fontWith = (
  { family, size }: Font,
  bold: boolean,
  italic: boolean,
): Font => ({
  family,
  size,
  ...(bold ? { bold } : {}),
  ...(italic ? { italic } : {}),
});

const BLOCKS = new Set(
  "ADDRESS,BLOCKQUOTE,DIV,DL,DD,DT,H1,H2,H3,H4,H5,H6,HR,LI,OL,P,PRE,TABLE,TR,UL".split(
    ",",
  ),
);
const NOT_SHOWN = new Set(["SCRIPT", "STYLE", "TEMPLATE", "TITLE", "NOSCRIPT"]);
const BOLD_TAGS = new Set(["B", "STRONG", "TH", "H1", "H2", "H3", "H4"]);
const ITALIC_TAGS = new Set(["I", "EM"]);

function isBold(element: HTMLElement, outside: boolean): boolean {
  const weight = element.style.fontWeight;
  if (!weight) return outside || BOLD_TAGS.has(element.tagName);
  return weight.startsWith("bold") || (numberIn(weight) ?? 0) >= 600;
}

function isItalic(element: HTMLElement, outside: boolean): boolean {
  const slant = element.style.fontStyle;
  if (!slant) return outside || ITALIC_TAGS.has(element.tagName);
  return slant !== "normal";
}

/** The first of these that is set and allowed. */
const firstSafe = (
  check: (text: string | undefined) => string | undefined,
  ...texts: readonly (string | null)[]
) => texts.map((text) => check(text ?? undefined)).find(Boolean);

/** The format inside an element: what it doesn't change is as outside. */
function formatIn(element: HTMLElement, { font, color }: Format): Format {
  const { style } = element;
  const size = /^([\d.]+)px$/.exec(style.fontSize)?.[1];
  const face = element.getAttribute("face");
  return {
    font: fontWith(
      {
        family: firstSafe(safeFamily, style.fontFamily, face) ?? font.family,
        size: safeFontSize(numberIn(size)) ?? font.size,
      },
      isBold(element, font.bold ?? false),
      isItalic(element, font.italic ?? false),
    ),
    color:
      firstSafe(safeColor, style.color, element.getAttribute("color")) ?? color,
  };
}

/** Collects the lines of an HTML text. A line has the format of its first visible characters. */
class LineCollector {
  readonly lines: TextLine[] = [];
  private text = "";
  private format?: Format;

  addText(text: string, format: Format) {
    // Browsers show white space as one space, but not the one that must not break.
    const shown = text.replaceAll(/[ \t\r\n\f]+/g, " ");
    this.text += this.text === "" ? shown.replace(/^ /, "") : shown;
    if (this.text.trim() !== "") this.format ??= format;
  }

  /** Between two blocks; blocks without text take no room. */
  endBlock(format: Format) {
    if (this.text.trim() !== "") this.endLine(format);
    this.text = "";
  }

  endLine(format: Format) {
    const text = this.text.replace(/ $/, "").replaceAll("\u00A0", " ");
    this.lines.push({ text, ...(this.format ?? format) });
    this.text = "";
    this.format = undefined;
  }
}

function collect(parent: HTMLElement, format: Format, into: LineCollector) {
  for (const node of parent.childNodes) {
    if (node.nodeType === Node.TEXT_NODE)
      into.addText(node.textContent ?? "", format);
    // Also leaves out drawings and formulas, which are no HTML elements.
    if (!(node instanceof HTMLElement) || NOT_SHOWN.has(node.tagName)) continue;
    const inside = formatIn(node, format);
    const isBlock = BLOCKS.has(node.tagName);
    if (node.tagName === "BR") into.endLine(format);
    if (isBlock) into.endBlock(format);
    collect(node, inside, into);
    if (isBlock) into.endBlock(inside);
  }
}

function htmlLines(html: string, format: Format): TextLine[] {
  const { body } = new DOMParser().parseFromString(html, "text/html");
  const collector = new LineCollector();
  collect(body, format, collector);
  collector.endBlock(format);
  return collector.lines;
}

/** Without the empty lines at both ends. */
function trimmed(lines: readonly TextLine[]): TextLine[] {
  const hasText = ({ text }: TextLine) => text.trim() !== "";
  return lines.slice(
    Math.max(0, lines.findIndex(hasText)),
    lines.findLastIndex(hasText) + 1,
  );
}

/** The lines of the text of a cell. */
export function linesOf(
  value: string,
  style: Style,
  byDefault: FontDefaults,
): TextLine[] {
  const format = formatOf(style, byDefault);
  if (isOn(style, "html")) return trimmed(htmlLines(value, format));
  return trimmed(value.split(/\r?\n/).map((text) => ({ text, ...format })));
}
