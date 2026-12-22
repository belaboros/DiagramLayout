// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/preact";
import { h } from "preact";
import { afterEach, describe, expect, it } from "vitest";
import {
  contentBounds,
  DiagramEditor,
  type Diagram,
  type Selection,
  type TextLine,
  toSvg,
} from "../src/index.ts";

import { label, LOOKS } from "./looks.ts";
import { edge, frame, grid, shape } from "./support.ts";

const SVG_NS = "http://www.w3.org/2000/svg";

const line = (text: string): TextLine => ({
  text,
  font: { family: "serif", size: 10 },
  color: "#123",
});

/** Shapes, a frame, a grid with names of its classes and dots, and labelled edges with arrowheads. */
const DIAGRAM: Diagram = {
  shapes: [
    frame("f", [0, 0, 300, 200]),
    { ...shape("a", [20, 20, 80, 40], "f"), lines: [line("A")] },
    {
      ...shape("b", [180, 120, 80, 40], "f"),
      outline: { kind: "ellipse" },
      lines: [line("B")],
    },
    { ...shape("c", [400, 300, 60, 60]), outline: { kind: "diamond" } },
  ],
  edges: [
    edge("e1", "a", "b", [
      [60, 40],
      [220, 140],
    ]),
    edge(
      "e2",
      "b",
      "c",
      [
        [220, 140],
        [430, 330],
      ],
      {
        label: label(5, -5),
        look: { ...LOOKS.edge, start: "hollow-diamond", dash: [4, 2] },
      },
    ),
  ],
};

function parse(text: string) {
  const document = new DOMParser().parseFromString(text, "image/svg+xml");
  expect(document.querySelector("parsererror")).toBeNull();
  return document.documentElement;
}

describe("toSvg: the file", () => {
  it("is framed by the content", () => {
    const root = parse(toSvg(DIAGRAM));
    const { x, y, w, h } = contentBounds(DIAGRAM);
    const sizes = [x - 20, y - 20, w + 40, h + 40].map(String);
    expect(root.getAttribute("viewBox")).toBe(sizes.join(" "));
    expect(root.getAttribute("width")).toBe(sizes[2]);
    expect(root.getAttribute("height")).toBe(sizes[3]);
    expect(root.getAttribute("transform")).toBeNull();
    expect(root.querySelector(".viewport")).toBeNull();
    expect(root.querySelector(":scope > g[transform]")).toBeNull();
  });

  it("is a standalone file", () => {
    const text = toSvg(DIAGRAM);
    expect(text.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(
      true,
    );
    const root = parse(text);
    expect(root.namespaceURI).toBe(SVG_NS);
    expect(root.tagName).toBe("svg");
    expect(text.match(/xmlns/g)).toHaveLength(1);
    expect(text).not.toContain("<link");
    expect(text).not.toMatch(/href/);
    const ids = new Set(
      [...root.querySelectorAll("[id]")].map((one) => one.id),
    );
    const urls = [...text.matchAll(/url\(#([^)]+)\)/g)].map(([, id]) => id);
    expect(urls.length).toBeGreaterThan(0);
    for (const id of urls) expect(ids).toContain(id);
  });
});

describe("toSvg: what it draws", () => {
  it("has no editor marks", () => {
    const text = toSvg(DIAGRAM);
    const root = parse(text);
    for (const selector of [
      "pattern",
      ".background",
      ".selection-outline",
      ".edge-band",
      ".handle",
      ".guide",
      ".rubberband",
      "[pointer-events]",
    ])
      expect(root.querySelector(selector), selector).toBeNull();
    expect(text).not.toContain("var(--de-");
  });

  it("holds every shape, edge and text", () => {
    const root = parse(toSvg(DIAGRAM));
    for (const id of ["f", "a", "b", "c", "e1", "e2"])
      expect(root.querySelector(`[data-id="${id}"]`), id).not.toBeNull();
    const texts = [...root.querySelectorAll("text")].map(
      (one) => one.textContent,
    );
    // The edges are between the frame and the shapes in it, as on the canvas.
    expect(texts).toEqual(["label", "A", "B"]);
    expect(root.querySelector('[data-id="b"] ellipse')).not.toBeNull();
    expect(root.querySelector('[data-id="c"] polygon')).not.toBeNull();
  });

  it("keeps markup as text", () => {
    const tricky = "a < b & c ]]>";
    const root = parse(
      toSvg({
        shapes: [{ ...shape("a", [0, 0, 80, 40]), lines: [line(tricky)] }],
        edges: [],
      }),
    );
    expect(root.querySelector("text")?.textContent).toBe(tricky);
  });

  it("writes an empty diagram as an empty picture", () => {
    const root = parse(toSvg({ shapes: [], edges: [] }));
    expect(root.getAttribute("viewBox")).toBe("-20 -20 40 40");
  });

  it("draws the names and dots of a grid", () => {
    const sizes = {
      headings: undefined,
      classNames: { columns: line("Cols"), rows: line("Rows") },
      dots: {
        radius: 3,
        look: LOOKS.shape,
        at: [{ column: "c1", row: "r1" }],
      },
    };
    const root = parse(
      toSvg({
        shapes: [
          grid("g", [0, 0, 130, 100], undefined, sizes),
          shape("c1", [40, 30, 20, 60], "g", "bar"),
          shape("c2", [70, 30, 20, 60], "g", "bar"),
          shape("r1", [30, 50, 80, 20], "g", "bar"),
        ],
        edges: [],
      }),
    );
    const texts = [...root.querySelectorAll(".grid-details text")];
    expect(texts.map((one) => one.textContent)).toEqual(["Cols", "Rows"]);
    expect(root.querySelector(".grid-details g[transform]")).not.toBeNull();
    expect(root.querySelectorAll(".grid-dot")).toHaveLength(1);
  });
});

/** Every outline, a frame, a turned and a left text, a grid with names and dots, edges with labels and heads. */
const EVERYTHING: Diagram = {
  shapes: [
    ...DIAGRAM.shapes,
    {
      ...shape("p", [500, 0, 90, 30]),
      outline: { kind: "pill" },
      lines: [
        line("one"),
        {
          ...line("two"),
          font: { family: "mono", size: 14, bold: true, italic: true },
        },
      ],
      textAt: "top-left",
    },
    {
      ...shape("r", [500, 60, 40, 90]),
      outline: { kind: "rect", radius: 6 },
      look: {
        fill: "#eee",
        stroke: "#f00",
        strokeWidth: 2,
        dash: [3, 1],
        opacity: 0.5,
        fillOpacity: 0.7,
      },
      lines: [line("turned")],
      turned: true,
      textAt: "bottom-left",
    },
    grid("g", [600, 200, 130, 100], undefined, {
      headings: undefined,
      classNames: { columns: line("Cols"), rows: line("Rows") },
      dots: {
        radius: 4,
        look: { fill: "#0aa", strokeWidth: 1 },
        at: [{ column: "c1", row: "r1" }],
      },
    }),
    { ...shape("c1", [640, 230, 20, 60], "g", "bar"), lines: [line("c1")] },
    shape("c2", [670, 230, 20, 60], "g", "bar"),
    { ...shape("r1", [630, 250, 90, 20], "g", "bar"), lines: [line("r1")] },
  ],
  edges: [
    ...DIAGRAM.edges,
    edge(
      "e3",
      "p",
      "r",
      [
        [545, 30],
        [520, 60],
      ],
      {
        label: { ...label(0, 0), lines: [line("x"), line("y")] },
        look: {
          stroke: "#00f",
          strokeWidth: 3,
          start: "circle",
          end: "hollow-triangle",
        },
      },
    ),
  ],
};

/** The prefix of the ids differs: the canvas has one per editor. */
const sameIds = (value: string) =>
  value.replace(/url\(#[\w-]+-arrow-(\d+)\)/, "url(#arrow-$1)");

const IGNORED = new Set(["pointer-events", "id"]);

/** Tag, attributes and text of an element and what is in it, without the marks of the editor. */
function drawnOf(element: Element): unknown {
  const attrs = [...element.attributes]
    .filter(({ name }) => !IGNORED.has(name))
    .map(({ name, value }) => [name, sameIds(value)])
    .toSorted(([a = ""], [b = ""]) => a.localeCompare(b));
  const children = [...element.children]
    .filter((child) => !child.matches(".selection-outline, .edge-band"))
    .map(drawnOf);
  const text = element.children.length === 0 ? element.textContent : "";
  return { tag: element.tagName, attrs, text, children };
}

function canvasOf(diagram: Diagram, selection: Selection) {
  const ignore = () => undefined;
  const { container } = render(
    h(DiagramEditor, {
      diagram,
      routing: { algorithm: "center-to-center" },
      selection,
      viewport: { tx: 30, ty: -10, scale: 0.5 },
      onSelect: ignore,
      onEdit: ignore,
      onViewport: ignore,
    }),
  );
  const viewport = container.querySelector(".viewport");
  if (!viewport) throw new Error("No canvas drawn");
  return viewport;
}

const PARTS = "[data-id], .grid-details, marker";

describe("toSvg: the same as the canvas", () => {
  afterEach(cleanup);

  it.each<[string, Selection]>([
    ["shapes", { kind: "shapes", ids: ["a", "f", "g"] }],
    ["an edge", { kind: "edge", id: "e2" }],
  ])("draws what the canvas draws, with %s selected", (_, selection) => {
    const canvas = canvasOf(EVERYTHING, selection);
    const exported = parse(toSvg(EVERYTHING));
    const partsOf = (root: Element) =>
      [...root.querySelectorAll(PARTS)].map(drawnOf);
    const drawn = partsOf(canvas);
    expect(drawn).toHaveLength(
      EVERYTHING.shapes.length + EVERYTHING.edges.length + 1 + 4,
    );
    expect(partsOf(exported)).toEqual(drawn);
  });
});
