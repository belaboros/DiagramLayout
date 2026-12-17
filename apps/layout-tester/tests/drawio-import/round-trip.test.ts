// @vitest-environment jsdom
// "Copy for Draw.io" and opening the copy again (AC-28).
import {
  layOutAll,
  moveEnd,
  moveShapes,
  toDrawio,
  type Diagram,
  type DiagramEdge,
  type DiagramShape,
} from "@diagram-layout/diagram-editor";
import { pointOfEnd, type Point } from "@diagram-layout/edge-layouter";
import { expect, test } from "vitest";
import { importPage, readPages } from "../../src/drawio-import/index.ts";
import { readOntologyLayout } from "../../src/ontology-import/index.ts";
import {
  filesOf,
  fixture as ontology,
  measure,
} from "../ontology-import/support.ts";
import { edge, fixture, model, vertex } from "./support.ts";

async function open(text: string): Promise<Diagram> {
  const [page] = readPages(text);
  if (!page) throw new Error("No page");
  const { diagram, messages } = importPage(await page.model());
  expect(messages).toEqual([]);
  return diagram;
}

/** Colours in HTML text come back as `rgb(…)`. */
const hex = (color: string) =>
  color.replace(/^rgb\((.+)\)$/, (_, parts: string) => {
    const bytes = parts.split(",").map((part) => Number(part).toString(16));
    return `#${bytes.map((byte) => byte.padStart(2, "0")).join("")}`;
  });

const textOf = (lines: DiagramShape["lines"]) =>
  lines.map(({ text, color, font: { size, bold, italic } }) => ({
    text,
    color: hex(color),
    size,
    bold: bold ?? false,
    italic: italic ?? false,
  }));

/** What has to survive; numbers within 1 unit, so whole ones are enough. */
const seen = (shape: DiagramShape | undefined) =>
  shape && {
    box: [shape.x, shape.y, shape.w, shape.h].map((value) => Math.round(value)),
    outline: shape.outline,
    look: shape.look,
    lines: textOf(shape.lines),
    turned: shape.turned ?? false,
  };

function expectSameShapes(before: Diagram, after: Diagram) {
  const copies = after.shapes.map(seen);
  for (const shape of before.shapes) expect(copies).toContainEqual(seen(shape));
}

function expectNear(actual: readonly Point[], expected: readonly Point[]) {
  expect(actual).toHaveLength(expected.length);
  for (const [i, [x, y]] of expected.entries()) {
    const [atX, atY] = actual[i] ?? [Number.NaN, Number.NaN];
    expect(Math.hypot(atX - x, atY - y)).toBeLessThan(1);
  }
}

function expectSameEnd(
  diagram: Diagram,
  edges: readonly [before: DiagramEdge, after: DiagramEdge],
  end: "source" | "target",
) {
  const [before, after] = edges.map(({ placed }) => placed?.[end]);
  expect(after?.side).toBe(before?.side);
  const shape = diagram.shapes.find(({ id }) => id === edges[0][end]);
  if (before && after && shape)
    expectNear([pointOfEnd(after, shape)], [pointOfEnd(before, shape)]);
}

/** The edges keep their order in a copy, but not their ids. */
function expectSameEdges(before: Diagram, after: Diagram) {
  expect(after.edges).toHaveLength(before.edges.length);
  const ends = (diagram: Diagram, { source, target }: DiagramEdge) =>
    [source, target].map((id) =>
      seen(diagram.shapes.find((one) => one.id === id)),
    );
  for (const [i, old] of before.edges.entries()) {
    const copy = after.edges[i];
    if (!copy) throw new Error(`No copy of ${old.id}`);
    expect(ends(after, copy)).toEqual(ends(before, old));
    expectNear(copy.points, old.points);
    expectSameEnd(before, [old, copy], "source");
    expectSameEnd(before, [old, copy], "target");
    expect(copy.look).toEqual(old.look);
    expect(textOf(copy.label?.lines ?? [])).toEqual(
      textOf(old.label?.lines ?? []),
    );
    expect(copy.label?.dx ?? 0).toBeCloseTo(old.label?.dx ?? 0, 0);
    expect(copy.label?.dy ?? 0).toBeCloseTo(old.label?.dy ?? 0, 0);
  }
}

const ROUTING = { algorithm: "center-to-center" };

/** Every outline, with moved shapes, placed ends, bend points, a loop and parallel edges. */
async function edited(): Promise<Diagram> {
  const opened = await open(
    model(
      [
        vertex("rect", { value: "Plain", style: "rounded=0;" }),
        vertex("round", { at: [300, 0, 100, 50], style: "rounded=1;" }),
        vertex("pill", {
          at: [0, 200, 120, 40],
          style: "rounded=1;arcSize=50;",
        }),
        vertex("ellipse", { at: [300, 200, 120, 80], style: "ellipse;" }),
        vertex("diamond", { at: [600, 200, 120, 80], style: "rhombus;" }),
        edge("p1", "rect round"),
        edge("p2", "round rect", { style: "dashed=1;" }),
        edge("p3", "rect round", { value: "third" }),
        edge("placed", "ellipse diamond"),
        edge("one", "ellipse pill"),
        edge("loop", "pill pill"),
        edge("bent", "rect ellipse", { bends: [[200, 120]] }),
      ].join(""),
    ),
  );
  const bent = opened.edges.filter(({ id }) => id === "bent");
  const laidOut = layOutAll(opened, ROUTING);
  const withBends = {
    ...laidOut,
    edges: laidOut.edges.map(
      (one) => bent.find(({ id }) => id === one.id) ?? one,
    ),
  };
  const moved = moveShapes(
    withBends,
    { ids: ["round", "diamond"], dx: 33, dy: 71 },
    ROUTING,
  );
  const ends = [
    ["placed", "source", { side: "top", at: 0.25 }],
    ["placed", "target", { side: "bottom", at: 0.8 }],
    ["one", "target", { side: "right", at: 0.5 }],
  ] as const;
  return ends.reduce<Diagram>(
    (diagram, [id, end, to]) => moveEnd(diagram, id, end, to),
    moved,
  );
}

test("an edited diagram comes back as it was copied", async () => {
  const before = await edited();
  const copy = toDrawio(before);
  expect(copy).toMatchObject({ shapes: 5, edges: 7 });
  const after = await open(copy.xml);
  expect(after.shapes).toHaveLength(5);
  expectSameShapes(before, after);
  expectSameEdges(before, after);
  // Automatic ends are still automatic.
  expect(after.edges.filter(({ placed }) => placed)).toHaveLength(2);
});

test.each([
  [["  two  spaces", " next"]],
  [["one   ", "", "   three   in   a   row "]],
  [["  only  one  line "]],
])("the spaces of the lines %j come back", async (texts) => {
  const value = texts.join("\n");
  const before = await open(
    model(
      vertex("a", { value }) +
        vertex("b", { at: [300, 0, 100, 50] }) +
        edge("e", "a b", { value }),
    ),
  );
  expect(before.shapes[0]?.lines.map(({ text }) => text)).toEqual(texts);
  const after = await open(toDrawio(before).xml);
  expectSameShapes(before, after);
  expectSameEdges(before, after);
});

test("a draw.io file with a container, styles and labels comes back", async () => {
  const before = await open(fixture("shapes.drawio"));
  const after = await open(toDrawio(before).xml);
  expect(after.shapes).toHaveLength(before.shapes.length);
  expectSameShapes(before, after);
  expectSameEdges(before, after);
  const members = ({ shapes }: Diagram) =>
    shapes.filter(({ parent }) => parent !== undefined).length;
  expect(members(after)).toBe(members(before));
});

test.each([1, 2, 3, 4] as const)(
  "an ontology of level %i comes back with its frames, grid and placed ends",
  async (level) => {
    const files = filesOf(ontology("acme-b-v2.0"), level);
    const before = readOntologyLayout(files, measure).diagram;
    const after = await open(toDrawio(before).xml);
    expectSameShapes(before, after);
    expectSameEdges(before, after);
  },
);

test("of two selected shapes only these and the edges between them come back", async () => {
  const before = await edited();
  const copy = toDrawio(before, ["rect", "round"]);
  const after = await open(copy.xml);
  const part = {
    shapes: before.shapes.filter(({ id }) => ["rect", "round"].includes(id)),
    edges: before.edges.filter(
      ({ id }) => id.startsWith("p") && id !== "placed",
    ),
  };
  expect(after.shapes).toHaveLength(2);
  expectSameShapes(part, after);
  expectSameEdges(part, after);
});
