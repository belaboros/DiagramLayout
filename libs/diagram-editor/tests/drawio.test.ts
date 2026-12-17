// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import {
  toDrawio,
  type Arrowhead,
  type Diagram,
  type DiagramShape,
  type TextLine,
} from "../src/index.ts";
import { label, LOOKS } from "./looks.ts";
import { edge, frame, grid, shape } from "./support.ts";

interface Cell {
  id: string | null;
  parent: string | null;
  value: string | null;
  style: Record<string, string>;
  geometry: (number | null)[];
  element: Element;
}

const numbers = (element: Element | null, names: string[]) =>
  names.map((name) => {
    const value = element?.getAttribute(name);
    return value === null || value === undefined ? null : Number(value);
  });

function cellOf(element: Element): Cell {
  const entries = (element.getAttribute("style") ?? "")
    .split(";")
    .filter(Boolean)
    .map((entry): [string, string] => {
      const [key = "", value = ""] = entry.split("=");
      return [key, value];
    });
  const geometry = element.querySelector("mxGeometry");
  return {
    id: element.getAttribute("id"),
    parent: element.getAttribute("parent"),
    value: element.getAttribute("value"),
    style: Object.fromEntries(entries),
    geometry: numbers(geometry, ["x", "y", "width", "height"]),
    element,
  };
}

function write(diagram: Diagram, ids?: string[]) {
  const { xml, shapes, edges } = toDrawio(diagram, ids);
  const document = new DOMParser().parseFromString(xml, "text/xml");
  expect(document.querySelector("parsererror")).toBeNull();
  expect(document.documentElement.tagName).toBe("mxGraphModel");
  const cells = [...document.querySelectorAll("root > mxCell")].map(cellOf);
  expect(cells.slice(0, 2).map(({ id, parent }) => [id, parent])).toEqual([
    ["0", null],
    ["1", "0"],
  ]);
  const vertices = cells.filter(
    ({ element }) => element.getAttribute("vertex") === "1",
  );
  const connectors = cells.filter(
    ({ element }) => element.getAttribute("edge") === "1",
  );
  return { xml, shapes, edges, cells, vertices, connectors };
}

const first = <T>([one]: readonly T[]): T => {
  if (one === undefined) throw new Error("Nothing written");
  return one;
};

const line = (text: string): TextLine => ({
  text,
  font: { family: '"IBM Plex Mono", monospace', size: 13, bold: true },
  color: "#123456",
});

const styleOf = (more: Partial<DiagramShape>) =>
  first(
    write({
      shapes: [{ ...shape("a", [10, 20, 80, 40]), ...more } as DiagramShape],
      edges: [],
    }).vertices,
  ).style;

describe("shapes for draw.io (AC-28)", () => {
  it("keep their position and size", () => {
    const { vertices, shapes } = write({
      shapes: [shape("a", [-10, 20.5, 80, 40])],
      edges: [],
    });
    expect(first(vertices)).toMatchObject({
      parent: "1",
      geometry: [-10, 20.5, 80, 40],
    });
    expect(shapes).toBe(1);
  });

  it.each([
    [{ kind: "rect", radius: 0 }, { rounded: "0" }],
    [
      { kind: "rect", radius: 6 },
      { rounded: "1", absoluteArcSize: "1", arcSize: "12" },
    ],
    [{ kind: "pill" }, { rounded: "1", absoluteArcSize: "1", arcSize: "40" }],
    [{ kind: "ellipse" }, { ellipse: "" }],
    [{ kind: "diamond" }, { rhombus: "" }],
  ] as const)("have the outline %o", (outline, style) => {
    expect(styleOf({ outline })).toMatchObject(style);
  });

  it("have their look", () => {
    const look = {
      fill: "#aabbcc",
      stroke: "#ddeeff",
      strokeWidth: 2,
      dash: [5, 4],
      opacity: 0.5,
      fillOpacity: 0.75,
    };
    expect(styleOf({ look })).toMatchObject({
      fillColor: "#aabbcc",
      strokeColor: "#ddeeff",
      strokeWidth: "2",
      dashed: "1",
      dashPattern: "5 4",
      opacity: "50",
      fillOpacity: "75",
    });
    expect(styleOf({ look: { strokeWidth: 1 } })).toMatchObject({
      fillColor: "none",
      strokeColor: "none",
      dashed: "0",
    });
  });

  it.each([
    ["middle", { align: "center", verticalAlign: "middle" }],
    ["top", { align: "center", verticalAlign: "top" }],
    ["top-left", { align: "left", verticalAlign: "top" }],
    ["bottom-left", { align: "left", verticalAlign: "bottom" }],
  ] as const)("have their text at %s", (textAt, style) => {
    expect(styleOf({ textAt })).toMatchObject(style);
  });

  it("have turned text", () => {
    expect(styleOf({ turned: true })).toMatchObject({ horizontal: "0" });
    expect(styleOf({})).not.toHaveProperty("horizontal");
  });
});

describe("text for draw.io", () => {
  const valueOf = (lines: TextLine[]) =>
    first(
      write({
        shapes: [{ ...shape("a", [0, 0, 80, 40]), lines }],
        edges: [],
      }).vertices,
    );

  it("is plain for one line, so that markup stays text", () => {
    const { value, style } = valueOf([line('<b>"a" & b</b>')]);
    expect(value).toBe('<b>"a" & b</b>');
    expect(style).toMatchObject({
      html: "0",
      fontFamily: "IBM Plex Mono, monospace",
      fontSize: "13",
      fontStyle: "1",
      fontColor: "#123456",
    });
  });

  it("is HTML for more lines, each in its font, with markup escaped", () => {
    const second = { ...line("<img src=x>"), color: "#abcdef" };
    const { value, style } = valueOf([line("one"), second]);
    expect(style["html"]).toBe("1");
    const html = new DOMParser().parseFromString(value ?? "", "text/html");
    const spans = [...html.querySelectorAll("span")];
    expect(spans.map(({ textContent }) => textContent)).toEqual([
      "one",
      "<img src=x>",
    ]);
    expect(html.querySelector("img")).toBeNull();
    expect(html.querySelectorAll("br")).toHaveLength(1);
    expect(spans[1]?.getAttribute("style")).toContain("color:#abcdef");
    expect(spans[0]?.getAttribute("style")).toContain("font-weight:bold");
  });

  it("keeps the spaces that HTML would drop, and lets single ones break", () => {
    const { value } = valueOf([line("  two  words here "), line(" ")]);
    const html = new DOMParser().parseFromString(value ?? "", "text/html");
    const texts = [...html.querySelectorAll("span")].map((one) =>
      one.textContent.replaceAll("\u00A0", "~"),
    );
    expect(texts).toEqual(["~ two~ words here~", "~"]);
  });

  it("can't add keys to a style, or break the XML", () => {
    const font = { family: "x;shape=image;image=http://a.test", size: 9 };
    const { value, style } = valueOf([
      { text: "a\u0000\u0007b\tc", font, color: "red;link=1" },
    ]);
    expect(style).not.toHaveProperty("shape");
    expect(style).not.toHaveProperty("image");
    expect(style).not.toHaveProperty("link");
    expect(value).toBe("ab\tc");
  });
});

describe("containers for draw.io", () => {
  const diagram: Diagram = {
    shapes: [
      shape("m", [130, 140, 40, 40], "inner"),
      shape("inner", [120, 120, 90, 90], "f", "container"),
      frame("f", [100, 100, 200, 150]),
      shape("free", [0, 0, 40, 40]),
    ],
    edges: [],
  };

  it("come before what is in them, whose place is relative to them", () => {
    const { vertices } = write(diagram);
    const [f, inner, m, free] = vertices;
    expect(f).toMatchObject({ parent: "1", geometry: [100, 100, 200, 150] });
    expect(f?.style).toMatchObject({ container: "1", collapsible: "0" });
    expect(inner).toMatchObject({ parent: f?.id, geometry: [20, 20, 90, 90] });
    expect(m).toMatchObject({ parent: inner?.id, geometry: [10, 20, 40, 40] });
    expect(free).toMatchObject({ parent: "1", geometry: [0, 0, 40, 40] });
  });

  it("are left out if they aren't selected", () => {
    const { vertices } = write(diagram, ["m"]);
    expect(vertices).toHaveLength(1);
    expect(first(vertices)).toMatchObject({
      parent: "1",
      geometry: [130, 140, 40, 40],
    });
  });

  it("show a grid with class names, bars and dots, also if only the grid is selected", () => {
    const bar = (id: string, box: [number, number, number, number]) => ({
      ...shape(id, box, "g", "bar"),
      lines: [line(id)],
    });
    const gridDiagram: Diagram = {
      shapes: [
        grid("g", [0, 0, 130, 100], undefined, {
          headings: undefined,
          classNames: { columns: line("Above"), rows: line("Beside") },
          dots: {
            radius: 7,
            look: { fill: "#00aaaa", strokeWidth: 2 },
            at: [{ column: "c2", row: "r1" }],
          },
        }),
        bar("c1", [48, 26, 32, 44]),
        bar("c2", [84, 26, 32, 44]),
        bar("r1", [28, 40, 92, 26]),
        shape("free", [400, 0, 40, 40]),
      ],
      edges: [],
    };
    const { vertices, shapes } = write(gridDiagram, ["g"]);
    expect(shapes).toBe(4);
    const [g, ...inside] = vertices;
    expect(inside.map(({ value }) => value)).toEqual([
      "c1",
      "c2",
      "r1",
      "Above",
      "Beside",
      "",
    ]);
    for (const { parent } of inside) expect(parent).toBe(g?.id);
    // The name of r1 is centred in the 20 units left of the first column.
    expect(inside[2]?.style["spacingRight"]).toBe("72");
    expect(inside[0]?.style["spacingBottom"]).toBe("30");
    expect(inside[4]?.style).toMatchObject({ horizontal: "0" });
    expect(inside[5]).toMatchObject({ geometry: [93, 46, 14, 14] });
    expect(inside[5]?.style).toHaveProperty("ellipse");
  });
});

const ENDS = [
  shape("a", [0, 0, 100, 40]),
  shape("b", [300, 0, 100, 40]),
  shape("c", [300, 300, 100, 40]),
];
const one = edge("e", "a", "b", [
  [25, 40],
  [60, 90],
  [200, 95.5],
  [300, 10],
]);
const writeEdge = (more: Partial<typeof one>) =>
  first(write({ shapes: ENDS, edges: [{ ...one, ...more }] }).connectors);

describe("edges for draw.io (AC-28)", () => {
  it("are connected, with their bend points and fixed ends", () => {
    const { vertices, connectors, edges } = write({
      shapes: ENDS,
      edges: [one],
    });
    const { element, style } = first(connectors);
    expect(edges).toBe(1);
    const ends = ["source", "target"].map((end) => element.getAttribute(end));
    expect(ends).toEqual([vertices[0]?.id, vertices[1]?.id]);
    const bends = [...element.querySelectorAll("Array > mxPoint")];
    expect(bends.map((bend) => numbers(bend, ["x", "y"]))).toEqual([
      [60, 90],
      [200, 95.5],
    ]);
    expect(style).toMatchObject({
      edgeStyle: "none",
      exitX: "0.25",
      exitY: "1",
      exitPerimeter: "0",
      entryX: "0",
      entryY: "0.25",
      entryPerimeter: "0",
    });
  });

  it("mark their automatic ends", () => {
    const end = { side: "bottom", at: 0.25 } as const;
    const markOf = (placed?: object) => writeEdge({ placed }).style["dlAuto"];
    expect(markOf()).toBe("source,target");
    expect(markOf({ source: end })).toBe("target");
    expect(markOf({ target: end })).toBe("source");
    expect(markOf({ source: end, target: end })).toBeUndefined();
  });

  it.each<[Arrowhead, string, string]>([
    ["none", "none", "0"],
    ["arrow", "open", "0"],
    ["triangle", "block", "1"],
    ["diamond", "diamond", "1"],
    ["circle", "oval", "1"],
    ["hollow-triangle", "block", "0"],
    ["hollow-diamond", "diamond", "0"],
    ["hollow-circle", "oval", "0"],
  ])("have the arrowhead %s", (head, arrow, fill) => {
    const look = {
      ...LOOKS.edge,
      stroke: "#cc0000",
      strokeWidth: 3,
      dash: [4, 3],
    };
    const { style } = writeEdge({
      look: { ...look, start: head, end: "none" },
    });
    expect(style).toMatchObject({
      startArrow: arrow,
      startFill: fill,
      endArrow: "none",
      strokeColor: "#cc0000",
      strokeWidth: "3",
      dashPattern: "4 3",
    });
    const atEnd = writeEdge({ look: { ...look, end: head } }).style;
    expect(atEnd).toMatchObject({ endArrow: arrow, endFill: fill });
  });
});

describe("labels and parts for draw.io", () => {
  it("put a label at its offset from the middle of its edge", () => {
    const { cells, connectors } = write({
      shapes: ENDS,
      edges: [{ ...one, label: label(7, -12.5) }],
    });
    const text = cells.find(({ value }) => value === "label");
    expect(text?.parent).toBe(first(connectors).id);
    const geometry = text?.element.querySelector("mxGeometry") ?? null;
    expect(geometry?.getAttribute("relative")).toBe("1");
    const offset = geometry?.querySelector('mxPoint[as="offset"]') ?? null;
    expect(numbers(offset, ["x", "y"])).toEqual([7, -12.5]);
  });

  it("write only the edges between selected shapes", () => {
    const edges = [
      one,
      edge("f", "b", "c", [
        [350, 40],
        [350, 300],
      ]),
    ];
    const part = write({ shapes: ENDS, edges }, ["a", "b"]);
    expect([part.shapes, part.edges]).toEqual([2, 1]);
    expect(part.vertices).toHaveLength(2);
    expect(part.connectors).toHaveLength(1);
    const all = write({ shapes: ENDS, edges });
    expect([all.shapes, all.edges]).toEqual([3, 2]);
  });
});
