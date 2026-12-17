// @vitest-environment jsdom
import type { DiagramEdge, DiagramShape } from "@diagram-layout/diagram-editor";
import { expect, test } from "vitest";
import {
  importPage,
  readPages,
  type DrawioDiagram,
} from "../../src/drawio-import/index.ts";
import { edge, fixture, model, vertex, withCompressedPage } from "./support.ts";

async function open(text: string): Promise<DrawioDiagram> {
  const [page] = readPages(text);
  if (!page) throw new Error("No page");
  return importPage(await page.model());
}

const openCells = (...cells: string[]) => open(model(cells.join("")));

async function shapeOf(style: string, value = ""): Promise<DiagramShape> {
  const { diagram } = await openCells(vertex("a", { style, value }));
  return found(diagram.shapes, "a");
}

/** An edge from a (0,0 to 100,50) to b (300,0 to 400,50). */
async function edgeOf(
  input: Parameters<typeof edge>[2],
  ...more: string[]
): Promise<DiagramEdge> {
  const { diagram } = await openCells(
    vertex("a"),
    vertex("b", { at: [300, 0, 100, 50] }),
    edge("e", "a b", input),
    ...more,
  );
  return found(diagram.edges, "e");
}

function found<T extends { id: string }>(all: readonly T[], id: string): T {
  const one = all.find((each) => each.id === id);
  if (!one) throw new Error(`No ${id}`);
  return one;
}

const boxOf = ({ x, y, w, h }: DiagramShape) => [x, y, w, h];
const textsOf = ({ lines }: Pick<DiagramShape, "lines">) =>
  lines.map(({ text }) => text);

const sample = fixture("shapes.drawio");
const [WHITE, BLACK] = ["#ffffff", "#000000"];
const SHARP = { kind: "rect", radius: 0 };
/** Id, role, box, outline, colours and texts of the shapes in the sample. */
const SAMPLE_SHAPES = [
  [
    "box",
    "container",
    [400, 40, 360, 180],
    SHARP,
    "#dae8fc",
    "#6c8ebf",
    ["Container"],
  ],
  ["in1", "shape", [420, 110, 100, 50], SHARP, WHITE, BLACK, ["Inside 1"]],
  ["in2", "shape", [640, 110, 100, 50], SHARP, WHITE, BLACK, ["Inside 2"]],
  [
    "rect",
    "shape",
    [40, 40, 120, 60],
    SHARP,
    "#fff2cc",
    "#d6b656",
    ["Rectangle"],
  ],
  [
    "round",
    "shape",
    [220, 40, 120, 60],
    { kind: "rect", radius: 9 },
    "#d5e8d4",
    "#82b366",
    ["Rounded"],
  ],
  [
    "pill",
    "shape",
    [40, 160, 120, 40],
    { kind: "pill" },
    WHITE,
    BLACK,
    ["Pill"],
  ],
  [
    "ellipse",
    "shape",
    [220, 150, 120, 80],
    { kind: "ellipse" },
    WHITE,
    BLACK,
    ["Ellipse"],
  ],
  [
    "diamond",
    "shape",
    [40, 280, 120, 80],
    { kind: "diamond" },
    WHITE,
    BLACK,
    ["Bold", "& more"],
  ],
  ["cylinder", "shape", [400, 280, 60, 80], SHARP, WHITE, BLACK, ["Cylinder"]],
];

test.each([
  ["uncompressed", sample],
  ["compressed", withCompressedPage(sample)],
])("the sample opens %s with its shapes (AC-13)", async (_, text) => {
  const { diagram, messages } = await open(text);
  expect(messages).toEqual([]);
  const rows = diagram.shapes.map((shape) => [
    shape.id,
    shape.role,
    boxOf(shape),
    shape.outline,
    shape.look.fill,
    shape.look.stroke,
    textsOf(shape),
  ]);
  expect(rows).toEqual(SAMPLE_SHAPES);
  expect(found(diagram.shapes, "in1").parent).toBe("box");
  expect(found(diagram.shapes, "box").textAt).toBe("top");
  expect(found(diagram.shapes, "box").lines[0]?.font.bold).toBe(true);
  expect(found(diagram.shapes, "ellipse").lines[0]).toEqual({
    text: "Ellipse",
    font: { family: "Helvetica", size: 16 },
    color: "#cc0000",
  });
});

test("the sample opens with its edges: bend points, ends, arrowheads, dashes and labels (AC-13)", async () => {
  const { diagram } = await open(sample);
  const dashed = found(diagram.edges, "e1");
  expect(dashed).toMatchObject({
    source: "rect",
    target: "round",
    points: [
      [160, 70],
      [220, 70],
    ],
    look: {
      stroke: "#0000ff",
      dash: [3, 3],
      start: "none",
      end: "hollow-triangle",
    },
    label: { dx: 0, dy: 0 },
  });
  expect(dashed.placed).toBeUndefined();
  expect(found(diagram.edges, "e2")).toMatchObject({
    points: [
      [160, 320],
      [240, 320],
      [280, 360],
      [400, 320],
    ],
    placed: {
      source: { side: "right", at: 0.5 },
      target: { side: "left", at: 0.5 },
    },
    look: { start: "diamond", end: "triangle" },
  });
  expect(found(diagram.edges, "e3").points).toEqual([
    [520, 135],
    [640, 135],
  ]);
  const labels = diagram.edges.map(({ id, label }) => [
    id,
    label && textsOf(label),
  ]);
  expect(Object.fromEntries(labels)).toEqual({
    e1: ["dashed"],
    e2: ["bends"],
    e3: ["inside"],
  });
});

test("what was copied in draw.io gives the same diagram as its file (AC-14)", async () => {
  const strip = ({ diagram }: DrawioDiagram) => ({
    shapes: diagram.shapes.map((shape) => ({ ...shape, id: "", parent: "" })),
    edges: diagram.edges.map((one) => ({
      ...one,
      id: "",
      source: "",
      target: "",
    })),
  });
  expect(strip(await open(fixture("clipboard.txt")))).toEqual(
    strip(await open(sample)),
  );
});

test.each([
  ["rounded=1;", { kind: "rect", radius: 7.5 }],
  ["rounded=1;arcSize=20;", { kind: "rect", radius: 10 }],
  ["rounded=1;absoluteArcSize=1;arcSize=12;", { kind: "rect", radius: 6 }],
  ["rounded=1;absoluteArcSize=1;arcSize=50;", { kind: "pill" }],
  ["rounded=1;arcSize=90;", { kind: "pill" }],
  ["shape=ellipse;", { kind: "ellipse" }],
  ["shape=rhombus;", { kind: "diamond" }],
  ["ellipse;shape=cloud;", { kind: "rect", radius: 0 }],
  ["shape=hexagon;rounded=1;", { kind: "rect", radius: 0 }],
])("the outline of the style %s", async (style, outline) => {
  expect((await shapeOf(style)).outline).toEqual(outline);
});

test.each([
  ["fillColor=none;strokeColor=none;strokeWidth=3;", { strokeWidth: 3 }],
  ["text;html=1;", { strokeWidth: 1 }],
  ["group", { strokeWidth: 1 }],
  [
    "fillColor=red;opacity=40;fillOpacity=50;",
    {
      fill: "red",
      stroke: "#000000",
      strokeWidth: 1,
      opacity: 0.4,
      fillOpacity: 0.5,
    },
  ],
  [
    "fillColor=light-dark(#ffe6cc, #36210a);strokeColor=default;",
    { fill: "#ffe6cc", stroke: "#000000", strokeWidth: 1 },
  ],
  [
    "fillColor=light-dark(rgb(1, 2, 3), #36210a);",
    { fill: "rgb(1, 2, 3)", stroke: "#000000", strokeWidth: 1 },
  ],
  [
    "dashed=1;dashPattern=4 2;strokeWidth=2;",
    { fill: "#ffffff", stroke: "#000000", strokeWidth: 2, dash: [8, 4] },
  ],
  [
    "dashed=1;dashPattern=4 2;strokeWidth=2;fixDash=1;",
    { fill: "#ffffff", stroke: "#000000", strokeWidth: 2, dash: [4, 2] },
  ],
])("the look of the style %s", async (style, look) => {
  expect((await shapeOf(style)).look).toEqual(look);
});

test("colours, fonts and dashes that aren't plain values get the default (AC-34)", async () => {
  const evil = "url(https://evil.example/a.svg#b)";
  const style = `fillColor=${evil};strokeColor=${evil};fontColor=${evil};fontFamily=${evil};fontSize=1e9;dashed=1;dashPattern=${evil};strokeWidth=-1;`;
  const plain = await shapeOf("dashed=1;", "Text");
  expect(await shapeOf(style, "Text")).toEqual(plain);
  const html = await shapeOf(
    "html=1;",
    `<span style="color:${evil};font-family:${evil}">Text</span>`,
  );
  expect(html.lines).toEqual(plain.lines);
  const { look } = await edgeOf({ style: `strokeColor=${evil};` });
  expect(look.stroke).toBe("#000000");
});

test("markup in a label becomes plain text, and scripts are dropped (AC-34)", async () => {
  const value =
    '<script>alert(1)</script><img src="https://evil.example/a.png" onerror="alert(2)"><div>One  <b>two</b></div><div><br></div><p style="font-size: 20px; color: rgb(1, 2, 3)"><i>Three&nbsp;&lt;b&gt;</i></p>';
  const { lines } = await shapeOf("html=1;fontStyle=1;", value);
  const base = { family: "Helvetica", size: 12, bold: true };
  expect(lines).toEqual([
    { text: "One two", font: base, color: "#000000" },
    { text: "", font: base, color: "#000000" },
    {
      text: "Three <b>",
      font: { ...base, size: 20, italic: true },
      color: "rgb(1, 2, 3)",
    },
  ]);
  expect(textsOf(await shapeOf("", "<b>1</b>\n2"))).toEqual(["<b>1</b>", "2"]);
});

test("white space that HTML doesn't show is dropped, and spaces that must not break stay", async () => {
  const value =
    "<div>\n  &nbsp; <b>One</b>&nbsp; two  </div>\n<div>&nbsp;</div><div> three</div>";
  const { lines } = await shapeOf("html=1;", value);
  expect(textsOf({ lines })).toEqual(["  One  two", "three"]);
  // The line has the format of its first visible characters.
  expect(lines[0]?.font.bold).toBe(true);
});

test.each([
  ["", "middle"],
  ["verticalAlign=top;", "top"],
  ["verticalAlign=top;align=left;", "top-left"],
  ["verticalAlign=bottom;align=left;", "bottom-left"],
  ["text;", "top-left"],
  ["swimlane;", "top"],
  ["swimlane;align=left;", "top-left"],
])("the place of the text of the style %j", async (style, textAt) => {
  expect((await shapeOf(style)).textAt).toBe(textAt);
});

test("turned text is turned, and a rotated shape is shown unrotated", async () => {
  const shape = await shapeOf("horizontal=0;rotation=30;");
  expect(shape.turned).toBe(true);
  expect(boxOf(shape)).toEqual([0, 0, 100, 50]);
});

test("places in nested containers add up, and hidden cells are skipped", async () => {
  const { diagram, messages } = await openCells(
    vertex("outer", { style: "container=1;", at: [100, 100, 400, 300] }),
    vertex("inner", {
      style: "swimlane;",
      at: [50, 60, 200, 200],
      parent: "outer",
    }),
    vertex("leaf", { at: [10, 40, 50, 30], parent: "inner" }),
    vertex("leaf2", { at: [100, 40, 50, 30], parent: "inner" }),
    edge("e", "leaf leaf2", { parent: "inner", bends: [[80, 100]] }),
    vertex("hidden", { more: 'visible="0"' }),
    vertex("inHidden", { parent: "hidden" }),
    edge("toHidden", "leaf hidden"),
    edge("hiddenEdge", "leaf -", { more: 'visible="0"' }),
  );
  expect(messages).toEqual([]);
  expect(
    diagram.shapes.map((one) => [one.id, one.role, one.parent, boxOf(one)]),
  ).toEqual([
    ["outer", "container", undefined, [100, 100, 400, 300]],
    ["inner", "container", "outer", [150, 160, 200, 200]],
    ["leaf", "shape", "inner", [160, 200, 50, 30]],
    ["leaf2", "shape", "inner", [250, 200, 50, 30]],
  ]);
  expect(diagram.edges.map(({ id }) => id)).toEqual(["e"]);
  expect(diagram.edges[0]?.points[1]).toEqual([230, 260]);
});

test("edges of shapes in a collapsed container end at the container", async () => {
  const { diagram, messages } = await openCells(
    vertex("c", { style: "swimlane;", more: 'collapsed="1"' }),
    vertex("in", { parent: "c" }),
    vertex("in2", { parent: "c" }),
    vertex("b", { at: [300, 0, 100, 50] }),
    edge("out", "in b"),
    edge("inside", "in in2"),
  );
  expect(diagram.shapes.map(({ id }) => id)).toEqual(["c", "b"]);
  expect(diagram.edges.map(({ id, source }) => [id, source])).toEqual([
    ["out", "c"],
  ]);
  expect(messages).toEqual([]);
});

test("a shape behind others is a container, so that it doesn't hide the edges on it", async () => {
  const { diagram } = await openCells(
    vertex("background", { at: [0, 0, 500, 500] }),
    vertex("a", { at: [20, 20, 100, 50] }),
    vertex("cover", { at: [10, 10, 200, 100] }),
  );
  expect(diagram.shapes.map(({ role }) => role)).toEqual([
    "container",
    "shape",
    "shape",
  ]);
});

test("cells with data of their own are read like the others", async () => {
  const { diagram } = await openCells(
    `<UserObject label="Named" link="https://example.org" id="u"><mxCell style="rhombus;" vertex="1" parent="1"><mxGeometry width="80" height="40" as="geometry"/></mxCell></UserObject>`,
    vertex("b", { at: [300, 0, 100, 40] }),
    edge("e", "u b"),
  );
  const shape = found(diagram.shapes, "u");
  expect([textsOf(shape), shape.outline.kind]).toEqual([["Named"], "diamond"]);
  expect(diagram.edges[0]?.points).toEqual([
    [80, 20],
    [300, 20],
  ]);
});

test("edges that aren't attached to a shape at both ends are left out and counted (AC-15)", async () => {
  const shapes = [vertex("a"), vertex("b", { at: [300, 0, 100, 50] })];
  const one = await openCells(
    ...shapes,
    edge("ok", "a b"),
    edge("loose", "a -"),
  );
  expect(one.diagram.shapes).toHaveLength(2);
  expect(one.diagram.edges.map(({ id }) => id)).toEqual(["ok"]);
  expect(one.messages).toEqual([expect.stringMatching(/^1 edge was left out/)]);
  const more = await openCells(
    ...shapes,
    edge("ok", "a b"),
    edge("l1", "- -"),
    edge("l2", "a ok"),
    edge("l3", "gone b"),
  );
  expect(more.messages).toEqual([
    expect.stringMatching(/^3 edges were left out/),
  ]);
});

test.each([
  ["exitX=0;exitY=0.25;", { source: { side: "left", at: 0.25 } }, [0, 12.5]],
  ["exitX=0.25;exitY=1;", { source: { side: "bottom", at: 0.25 } }, [25, 50]],
  [
    "exitX=0.5;exitY=0;exitDx=10;exitDy=0;",
    { source: { side: "top", at: 0.6 } },
    [60, 0],
  ],
])(
  "a fixed connection point is a placed end: %s",
  async (style, placed, start) => {
    const { placed: actual, points } = await edgeOf({ style });
    expect(actual).toEqual(placed);
    expect(points[0]).toEqual(start);
  },
);

test.each([
  ["the centre", "exitX=0.5;exitY=0.5;"],
  ["a point near a side", "exitX=0.5;exitY=0.1;exitPerimeter=0;"],
  ["a point moved in from a side", "exitX=0;exitY=0.5;exitDx=30;exitDy=0;"],
])(
  "an end fixed to %s inside the shape is automatic (AC-13)",
  async (_, style) => {
    const straight = await edgeOf({ style });
    expect(straight.placed).toBeUndefined();
    expect(straight.points).toEqual([
      [100, 25],
      [300, 25],
    ]);
    const bent = await edgeOf({ style, bends: [[50, 200]] });
    expect(bent.points[0]).toEqual([50, 50]);
  },
);

test("an end inside the shape aims at the placed end on the other side", async () => {
  const { placed, points } = await edgeOf({
    style: "exitX=1;exitY=0.5;entryX=0.5;entryY=0.5;",
  });
  expect(placed).toEqual({ source: { side: "right", at: 0.5 } });
  expect(points).toEqual([
    [100, 25],
    [300, 25],
  ]);
});

test.each([
  // 0.146447 is on the circle at 45 degrees; 0.2 is inside it, and 0.1 is outside.
  ["ellipse;", "0.146447", true],
  ["ellipse;", "0.2", false],
  ["ellipse;", "0.1", true],
  ["rhombus;", "0.25", true],
  ["rhombus;", "0.3", false],
])(
  "in the outline of %s, the point at %s of both sides is a placed end: %s",
  async (shape, at, isPlaced) => {
    const { diagram } = await openCells(
      vertex("a", { style: shape, at: [0, 0, 100, 100] }),
      vertex("b", { at: [300, 25, 100, 50] }),
      edge("e", "a b", { style: `exitX=${at};exitY=${at};exitPerimeter=0;` }),
    );
    const { placed, points } = found(diagram.edges, "e");
    expect(placed !== undefined).toBe(isPlaced);
    if (!isPlaced) expect(points[0]).toEqual([100, 50]);
  },
);

test("the ends that Copy for Draw.io marks stay automatic and keep their points", async () => {
  const ends =
    "exitX=1;exitY=0.2;exitPerimeter=0;entryX=0;entryY=0.2;entryPerimeter=0;";
  const both = await edgeOf({ style: `${ends}dlAuto=source,target;` });
  expect(both.points).toEqual([
    [100, 10],
    [300, 10],
  ]);
  expect(both.placed).toBeUndefined();
  const one = await edgeOf({ style: `${ends}dlAuto=target;` });
  expect(one.placed).toEqual({ source: { side: "right", at: 0.2 } });
});

test("an automatic end aims at the nearest bend point", async () => {
  const { points } = await edgeOf({
    bends: [
      [50, 200],
      [350, 200],
    ],
  });
  expect(points).toEqual([
    [50, 50],
    [50, 200],
    [350, 200],
    [350, 50],
  ]);
});

test("edges without bend points between overlapping shapes and to the same shape are visible", async () => {
  const { diagram } = await openCells(
    vertex("a"),
    vertex("b", { at: [50, 20, 100, 50] }),
    edge("over", "a b"),
    edge("self", "a a"),
  );
  for (const { points } of diagram.edges)
    expect(points.length).toBeGreaterThan(2);
});

test.each([
  ["endArrow=none;startArrow=classic;", "triangle", "none"],
  ["endArrow=open;startArrow=oval;startFill=0;", "hollow-circle", "arrow"],
  [
    "endArrow=diamondThin;endFill=0;startArrow=blockThin;",
    "triangle",
    "hollow-diamond",
  ],
  ["endArrow=ERmany;", "none", "none"],
])("the arrowheads of the style %s", async (style, start, end) => {
  expect((await edgeOf({ style })).look).toMatchObject({ start, end });
});

test("labels of edges are where draw.io shows them", async () => {
  const child = (geometry: string) =>
    `<mxCell id="l" value="Side" style="edgeLabel;html=1;" vertex="1" connectable="0" parent="e"><mxGeometry relative="1" ${geometry} as="geometry"><mxPoint x="3" y="-4" as="offset"/></mxGeometry></mxCell>`;
  const own = await edgeOf({ value: "Own", geometry: 'x="0.5" y="10"' });
  expect(own.label).toMatchObject({
    lines: [{ text: "Own" }],
    dx: 50,
    dy: -10,
  });
  const cell = await edgeOf({}, child('x="-1"'));
  expect(cell.label).toMatchObject({
    lines: [{ text: "Side" }],
    dx: -97,
    dy: -4,
  });
  const { messages, diagram } = await openCells(
    vertex("a"),
    vertex("b", { at: [300, 0, 100, 50] }),
    edge("e", "a b", { value: "Own" }),
    child(""),
  );
  expect(found(diagram.edges, "e").label?.lines[0]?.text).toBe("Own");
  expect(messages).toEqual([expect.stringMatching(/^1 label was left out/)]);
});

test("an id that is used twice is refused, and cells in a circle are never shown", async () => {
  await expect(openCells(vertex("a"), vertex("a"))).rejects.toThrow('"a"');
  const { diagram } = await openCells(
    vertex("x", { parent: "y" }),
    vertex("y", { parent: "x" }),
  );
  expect(diagram.shapes).toEqual([]);
});
