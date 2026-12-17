// The tester shows a layout file as the ontology diagram editor does (AC-11). The expected files hold what the
// code of that editor at 9c1f0ad gives for the same files: names, kinds, colours, routes, and the places of the
// bars with the measurer of `support.ts`. That editor dropped the frames of version 2, which don't say who made
// them; the expected file has them as empty frames (FR-33). They were exported once and are not edited.
import type {
  DiagramEdge,
  DiagramShape,
  ShapeLook,
} from "@diagram-layout/diagram-editor";
import { expect, test } from "vitest";
import { readOntologyLayout } from "../../src/ontology-import/index.ts";
import { filesOf, fixture, measure } from "./support.ts";

interface Expected {
  shapes: { id: string }[];
  edges: { id: string }[];
  grids: object[];
}

const strokeOf = ({
  stroke,
  strokeWidth,
  dash,
}: Pick<ShapeLook, "stroke" | "strokeWidth" | "dash">) =>
  `${String(stroke)} ${String(strokeWidth)} ${dash?.join(" ") ?? "none"}`;

const shapeAsOld = (shape: DiagramShape) => {
  const { id, parent = null, role, x, y, w, h, outline, look } = shape;
  return {
    id,
    parent,
    role,
    box: [x, y, w, h],
    outline:
      outline.kind === "rect" ? `rect ${String(outline.radius)}` : outline.kind,
    fill: look.fill,
    fillOpacity: look.fillOpacity ?? 1,
    stroke: strokeOf(look),
    lines: shape.lines.map(({ text, font, color }) => ({
      text,
      size: font.size,
      bold: font.bold ?? false,
      color,
    })),
    turned: shape.turned ?? false,
  };
};

const edgeAsOld = (edge: DiagramEdge) => {
  const { id, source, target, points, placed = null, look, label } = edge;
  const line = label?.lines[0];
  return {
    id,
    source,
    target,
    points,
    placed,
    stroke: strokeOf(look),
    arrowhead: look.end,
    label: line
      ? {
          text: line.text,
          size: line.font.size,
          color: line.color,
          dx: label.dx,
          dy: label.dy,
        }
      : null,
  };
};

const gridsAsOld = (shapes: readonly DiagramShape[]) =>
  shapes
    .filter((shape) => shape.role === "grid")
    .map(({ id, grid }) => {
      const { columns, rows, dots, headings, classNames, min } = grid;
      return {
        id,
        columns,
        rows,
        dots: dots?.at.map(({ column, row }) => `${column} ${row}`) ?? [],
        headings: headings ? [headings.columns.id, headings.rows.id] : [],
        classNames: classNames
          ? [classNames.columns.text, classNames.rows.text]
          : null,
        min,
      };
    });

const byId = (a: { id: string }, b: { id: string }) => (a.id < b.id ? -1 : 1);

const SAMPLES = ["acme-v4.0", "acme-b-v2.0"].flatMap((name) =>
  ([1, 2, 3, 4] as const).map((level) => ({ name, level })),
);
const OLD_FORMATS = [2, 4, 5].map((version) => ({
  name: `format-${String(version)}`,
  level: 2 as const,
}));

test.each([...SAMPLES, ...OLD_FORMATS])(
  "$name, level $level looks as in the old editor (AC-11)",
  ({ name, level }) => {
    const texts = fixture(name);
    const { diagram, messages } = readOntologyLayout(
      filesOf(texts, level),
      measure,
    );
    const expected = JSON.parse(
      texts[`expected.L${String(level)}.json`] ?? "",
    ) as Expected;
    expect(diagram.shapes.map(shapeAsOld).toSorted(byId)).toEqual(
      expected.shapes,
    );
    expect(diagram.edges.map(edgeAsOld).toSorted(byId)).toEqual(expected.edges);
    expect(gridsAsOld(diagram.shapes)).toEqual(expected.grids);
    expect(messages).toHaveLength(name === "format-2" ? 2 : 0);
  },
);
