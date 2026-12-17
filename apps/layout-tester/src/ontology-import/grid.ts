// The sizes that arranging a crossing grid needs. Its bars get their places from the box of the grid alone, so
// the texts are measured once, here.
// Adapted from OntologyTools, apps/ontology-diagram-editor/src/layout/grids.ts and frame-context.ts at 9c1f0ad
// (Apache 2.0).
import type {
  Box,
  Font,
  GridSizes,
  Size,
  TextLine,
} from "@diagram-layout/diagram-editor";
import { dotsOf, headingsIn, splitBars, type GridInput } from "./grid-bars.ts";
import { FRAME, GRID } from "./guide.ts";
import { barLook, nameOf, plainLook } from "./look.ts";

/** The width of a text in pixels. */
export type TextMeasurer = (text: string, font: Font) => number;

const INSETS = {
  side: FRAME.padding,
  top: FRAME.padding,
  bottom: FRAME.padding + FRAME.labelBand,
};

/** The width of the widest line, rounded up. */
function widest(lines: readonly TextLine[], measure: TextMeasurer): number {
  const widths = lines.map(({ text, font }) => measure(text, font));
  return Math.ceil(Math.max(0, ...widths) / GRID.step) * GRID.step;
}

/** The room that the name or heading of a class needs along its edge, and the strip that holds it. */
interface ClassSize {
  length: number;
  /** Of a heading, across its edge. */
  thickness?: number;
  strip: number;
}

function headingSize(
  lines: readonly TextLine[],
  measure: TextMeasurer,
): Required<ClassSize> {
  const { paddingX, paddingY, gap } = GRID.heading;
  const sizes = lines.map(({ font }) => font.size);
  const sum = sizes.reduce((total, size) => total + size, 0);
  const height = Math.ceil(sizes.length > 1 ? 1.1 * sum : sum);
  const thickness = height + 2 * paddingY;
  const length = widest(lines, measure) + 2 * paddingX;
  return { length, thickness, strip: thickness + gap };
}

/** The length of these bars, at least as long as what is over all of them. */
function along(count: number, bar: number, over: ClassSize): number {
  const bars = Math.max(1, count);
  const length = bars * (bar + GRID.gap);
  if (over.thickness === undefined) return Math.max(length, over.length);
  // A heading ends where the last bar ends, so each bar gets the same part of what is missing.
  return Math.max(length, Math.ceil((over.length + GRID.gap) / bars) * bars);
}

/** `labelWidth` is what the label of the grid needs. */
export function gridSizes(
  input: GridInput,
  labelWidth: number,
  measure: TextMeasurer,
): GridSizes {
  const { ontology, choice } = input;
  const headings = headingsIn(input);
  const others = input.bars.filter(
    (bar) => bar !== headings?.columns && bar !== headings?.rows,
  );
  const bars = splitBars(input, others);
  const at = dotsOf(input, bars);

  const classLine = (iri = ""): TextLine => ({
    text: iri && nameOf(ontology, iri),
    ...GRID.className,
  });
  const classNames = {
    columns: classLine(choice?.columns.class),
    rows: classLine(choice?.rows.class),
  };
  const classSize = (direction: "columns" | "rows"): ClassSize => {
    const id = headings?.[direction];
    if (id !== undefined)
      return headingSize(plainLook(ontology, id).lines, measure);
    const length = widest([classNames[direction]], measure);
    return { length, strip: GRID.band };
  };
  const [overColumns, besideRows] = [classSize("columns"), classSize("rows")];

  const barWidth = (direction: "columns" | "rows") => {
    const kind = direction === "columns" ? "column" : "row";
    const lines = bars[direction].flatMap(
      (id) => barLook(ontology, id, kind).lines,
    );
    return widest(lines, measure) + 2 * GRID.name.paddingX;
  };
  const barHeight = GRID.barFont.size + 2 * GRID.name.paddingY;
  const names: Size = { w: barWidth("rows"), h: barHeight };
  const strips = { top: overColumns.strip, left: besideRows.strip };
  const { side, top, bottom } = INSETS;
  const width = along(bars.columns.length, barWidth("columns"), overColumns);
  const height = along(bars.rows.length, barHeight, besideRows);
  return {
    ...bars,
    ...(headings
      ? {
          headings: {
            columns: {
              id: headings.columns,
              thickness: overColumns.thickness ?? 0,
            },
            rows: { id: headings.rows, thickness: besideRows.thickness ?? 0 },
          },
        }
      : {}),
    ...(choice && !headings ? { classNames } : {}),
    ...(at.length > 0 ? { dots: { ...GRID.dot, at } } : {}),
    insets: INSETS,
    strips,
    names,
    gap: GRID.gap,
    min: {
      w: Math.max(2 * side + strips.left + names.w + width, labelWidth),
      h: top + bottom + strips.top + names.h + height,
    },
  };
}

/** The stored box, but large enough to give every bar a width; only a hand edit stores a smaller one. */
export function drawableBox(
  box: Box,
  { columns, rows, insets, strips, names, gap }: GridSizes,
): Box {
  const along = (count: number) => Math.max(1, count) * (gap + 1);
  const w = 2 * insets.side + strips.left + names.w + along(columns.length);
  const h =
    insets.top + insets.bottom + strips.top + names.h + along(rows.length);
  return { ...box, w: Math.max(box.w, w), h: Math.max(box.h, h) };
}
