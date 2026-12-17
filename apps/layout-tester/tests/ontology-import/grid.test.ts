import { arrangeGrid, type DiagramShape } from "@diagram-layout/diagram-editor";
import { expect, test } from "vitest";
import { readOntologyLayout } from "../../src/ontology-import/index.ts";
import {
  box,
  filesOf,
  IRI,
  layoutName,
  layoutText,
  measure,
  turtle,
  TURTLE,
} from "./support.ts";

const iri = (name: string) => IRI + name;
const bars = ["c1", "c2", "c3", "r1", "r2"];
const CHOICE = {
  columns: { class: iri("C") },
  rows: { class: iri("R"), order: [iri("r2")] },
};
const ontology = turtle(`
  :C a owl:Class ; :level 1 ; rdfs:label "Column" ; owl:oneOf ( :c2 :c1 ) .
  :R a owl:Class ; :level 1 .
  :with a owl:ObjectProperty ; :level 1 . :rare a owl:ObjectProperty ; :level 3 .
  :W a owl:NamedIndividual ; :level 1 ; :with :c1 , :c2 , :c3 , :r1 , :r2 .
  :r1 a :R ; :level 1 . :r2 a :R ; :level 1 ; :rare :c3 .
  :c3 a :C ; :level 1 . :c1 a :C ; :level 1 ; :with :r1 . :c2 a :C ; :level 2 .
`);

/** The grid W at a level; it is made at level 1. */
function gridAt(level: 1 | 2 | 3, choice: object = CHOICE, text = ontology) {
  const grid = { ...box(0, 0, 600, 400), bars: bars.map(iri) };
  const files = Object.fromEntries(
    [1, 2, 3].map((l) => [
      layoutName(l),
      layoutText(6, {
        grids: { [iri("W")]: l === 1 ? { ...grid, ...choice } : grid },
      }),
    ]),
  );
  const { diagram, messages } = readOntologyLayout(
    filesOf({ ...files, [TURTLE]: text }, level),
    measure,
  );
  const shape = diagram.shapes.find(({ role }) => role === "grid");
  if (shape?.role !== "grid") throw new Error("No grid");
  return { shape, sizes: shape.grid, shapes: diagram.shapes, messages };
}
const names = (ids: readonly string[]) =>
  ids.map((id) => id.replace(IRI, "")).join(" ");

test("bars are split by their types and ordered by choice, closed list and file", () => {
  const { sizes, messages } = gridAt(2);
  // c2 is first in the closed list, but it comes only at level 2, after the grid was made.
  expect(names(sizes.columns)).toBe("c1 c3 c2");
  expect(names(sizes.rows)).toBe("r2 r1");
  expect(messages).toEqual([]);
});

test("there is a dot where a column and a row have a link at this level", () => {
  const dots = (level: 1 | 2 | 3) =>
    gridAt(level).sizes.dots?.at.map(({ column, row }) => names([column, row]));
  expect(dots(2)).toEqual(["c1 r1"]);
  expect(dots(3)).toEqual(["c1 r1", "c3 r2"]);
});

test("without headings the names of the classes are part of the grid", () => {
  const { classNames, headings } = gridAt(1).sizes;
  expect(classNames?.columns.text).toBe("Column");
  expect(classNames?.rows.text).toBe(":R");
  expect(headings).toBeUndefined();
});

test("the bars are where the box of the grid says", () => {
  const { shape, shapes } = gridAt(1);
  const { boxes } = arrangeGrid(shape, shape.grid);
  const placed = shapes.filter(({ role }) => role === "bar");
  expect(placed).toHaveLength(bars.length);
  for (const bar of placed) expect(bar).toMatchObject(boxes.get(bar.id) ?? {});
});

const isAllRows = ({ sizes }: ReturnType<typeof gridAt>) =>
  sizes.columns.length === 0 &&
  sizes.rows.length === bars.length &&
  sizes.dots === undefined;

test("if no file describes the grid, all bars are rows, and a message says so", () => {
  const grid = gridAt(2, {});
  expect(isAllRows(grid)).toBe(true);
  expect(grid.messages).toEqual([expect.stringContaining(":W")]);
  expect(grid.messages[0]).toContain("rows");
});

test("without a usable Turtle file all bars are rows, and a message says so", () => {
  const grid = gridAt(2, CHOICE, "oops");
  expect(isAllRows(grid)).toBe(true);
  expect(grid.messages.some((text) => text.includes("rows"))).toBe(true);
});

test("a grid that is stored too small for its bars is drawn larger", () => {
  const files = {
    [TURTLE]: ontology,
    [layoutName(1)]: layoutText(6, {
      grids: {
        [iri("W")]: { ...box(0, 0, 10, 10), bars: bars.map(iri), ...CHOICE },
      },
    }),
  };
  const { shapes } = readOntologyLayout(filesOf(files, 1), measure).diagram;
  const isDrawable = ({ w, h }: DiagramShape) => w > 0 && h > 0;
  expect(shapes.every(isDrawable)).toBe(true);
});
