// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/preact";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DiagramEditor,
  type Diagram,
  type DiagramEditorProps,
  type DiagramShape,
  type TextLine,
} from "../src/index.ts";
import { STYLES, THEME_PROPERTIES } from "../src/chrome/styles.ts";
import { label, LOOKS } from "./looks.ts";
import { edge, frame, grid, ROUTING, shape } from "./support.ts";

afterEach(cleanup);

const ignore = () => undefined;

function draw(diagram: Diagram, more: Partial<DiagramEditorProps> = {}) {
  const { container } = render(
    <DiagramEditor
      diagram={diagram}
      routing={ROUTING}
      selection={undefined}
      viewport={{ tx: 0, ty: 0, scale: 1 }}
      onSelect={ignore}
      onEdit={ignore}
      onViewport={ignore}
      {...more}
    />,
  );
  const one = (selector: string): Element => {
    const element = container.querySelector(selector);
    if (!element) throw new Error(`Nothing drawn for ${selector}`);
    return element;
  };
  const all = (selector: string) => [...container.querySelectorAll(selector)];
  return { container, one, all };
}

const drawShape = (more: Partial<DiagramShape>) =>
  draw({
    shapes: [{ ...shape("a", [10, 20, 80, 40]), ...more } as DiagramShape],
    edges: [],
  });

const attributes = (element: Element, names: string[]) =>
  names.map((name) => element.getAttribute(name));

const line = (text: string, size = 10): TextLine => ({
  text,
  font: { family: "serif", size },
  color: "#123",
});

describe("shapes", () => {
  it.each([
    [{ kind: "rect", radius: 5 }, "5"],
    [{ kind: "rect", radius: 99 }, "20"],
    [{ kind: "pill" }, "20"],
  ] as const)("draws the outline %o", (outline, rx) => {
    const drawn = drawShape({ outline }).one('[data-id="a"] rect');
    expect(
      attributes(drawn, ["x", "y", "width", "height", "rx", "ry"]),
    ).toEqual(["10", "20", "80", "40", rx, rx]);
  });

  it("draws an ellipse and a diamond", () => {
    const ellipse = drawShape({ outline: { kind: "ellipse" } }).one("ellipse");
    expect(attributes(ellipse, ["cx", "cy", "rx", "ry"])).toEqual([
      "50",
      "40",
      "40",
      "20",
    ]);
    cleanup();
    const diamond = drawShape({ outline: { kind: "diamond" } }).one("polygon");
    expect(diamond.getAttribute("points")).toBe("50,20 90,40 50,60 10,40");
  });

  it("draws the look", () => {
    const names = ["fill", "stroke", "stroke-width", "stroke-dasharray"];
    const look = { fill: "#abc", stroke: "#def", strokeWidth: 2, dash: [5, 4] };
    const full = { ...look, opacity: 0.5, fillOpacity: 0.75 };
    const drawn = drawShape({ look: full }).one('[data-id="a"] rect');
    expect(attributes(drawn, names)).toEqual(["#abc", "#def", "2", "5 4"]);
    expect(attributes(drawn, ["opacity", "fill-opacity"])).toEqual([
      "0.5",
      "0.75",
    ]);
    cleanup();
    const bare = drawShape({ look: { strokeWidth: 1 } });
    expect(attributes(bare.one('[data-id="a"] rect'), names)).toEqual([
      "none",
      "none",
      "1",
      null,
    ]);
  });
});

describe("text", () => {
  it("draws text in its font and colour, and never as markup", () => {
    const text = '<img src="http://example.test/x.png"><script>1</script>';
    const font = { family: "serif", size: 14, bold: true, italic: true };
    const { one, all } = drawShape({
      lines: [{ text, font, color: "#123" }],
    });
    const drawn = one("text");
    expect(drawn.textContent).toBe(text);
    expect(
      attributes(drawn, [
        "font-family",
        "font-size",
        "font-weight",
        "font-style",
        "fill",
      ]),
    ).toEqual(["serif", "14", "bold", "italic", "#123"]);
    expect(all("img, script")).toEqual([]);
  });

  it.each([
    ["middle", "50", "middle", 34, 46],
    ["top", "50", "middle", 32, 44],
    ["top-left", "24", "start", 32, 44],
    ["bottom-left", "24", "start", 36, 48],
  ] as const)("places two lines at %s", (textAt, x, anchor, first, second) => {
    const { all } = drawShape({ textAt, lines: [line("one"), line("two")] });
    const texts = all("text");
    expect(texts.map((text) => text.textContent)).toEqual(["one", "two"]);
    for (const text of texts)
      expect(attributes(text, ["x", "text-anchor"])).toEqual([x, anchor]);
    expect(texts.map((text) => Number(text.getAttribute("y")))).toEqual([
      first,
      second,
    ]);
  });

  it("turns text around the centre of its shape", () => {
    const { one } = drawShape({ turned: true, lines: [line("one")] });
    const turned = one("text").closest("[transform^=rotate]");
    expect(turned?.getAttribute("transform")).toBe("rotate(-90 50 40)");
  });
});

describe("frames", () => {
  it("draws frames, then edges, then the other shapes", () => {
    const { all } = draw({
      shapes: [
        shape("a", [20, 20, 40, 40], "f"),
        frame("f", [0, 0, 200, 150]),
        shape("c", [300, 0, 90, 90], undefined, "container"),
        shape("b", [120, 20, 40, 40], "f"),
      ],
      edges: [
        edge("e", "a", "b", [
          [60, 40],
          [120, 40],
        ]),
      ],
    });
    expect(all("[data-id]").map((one) => one.getAttribute("data-id"))).toEqual([
      "f",
      "c",
      "e",
      "a",
      "b",
    ]);
  });

  it("draws an outer frame behind an inner one that is listed first", () => {
    const { all } = draw({
      shapes: [
        frame("inner", [20, 20, 90, 90], "outer"),
        frame("outer", [0, 0, 200, 150]),
      ],
      edges: [],
    });
    expect(all("[data-id]").map((one) => one.getAttribute("data-id"))).toEqual([
      "outer",
      "inner",
    ]);
  });
});

describe("grids", () => {
  const bar = (id: string, box: [number, number, number, number]) => ({
    ...shape(id, box, "g", "bar"),
    lines: [line(`name of ${id}`)],
  });
  const bars = [
    bar("r1", [28, 40, 92, 26]),
    bar("c1", [48, 26, 32, 44]),
    bar("c2", [84, 26, 32, 44]),
  ];
  const centre = (text: Element | undefined) =>
    text && attributes(text, ["x", "y"]).map(Number);

  it("draws a grid: class names, columns, rows, dots", () => {
    const { one, all } = draw({
      shapes: [
        ...bars,
        grid("g", [0, 0, 130, 100], undefined, {
          headings: undefined,
          classNames: { columns: line("Above"), rows: line("Beside") },
          dots: {
            radius: 7,
            look: { fill: "#0aa", strokeWidth: 2 },
            at: [{ column: "c2", row: "r1" }],
          },
        }),
      ],
      edges: [],
    });
    const drawn = all("[data-id], .grid-dot");
    expect(drawn.map((one) => one.getAttribute("data-id"))).toEqual([
      "g",
      "c1",
      "c2",
      "r1",
      null,
    ]);
    expect(attributes(one(".grid-dot"), ["cx", "cy", "r", "fill"])).toEqual([
      "100",
      "53",
      "7",
      "#0aa",
    ]);
    const text = (content: string) =>
      all("text").find((one) => one.textContent === content);
    expect(centre(text("Above"))).toEqual([84, 18]);
    expect(centre(text("Beside"))).toEqual([19, 55]);
    // Where no other bar crosses: above the first row, and left of the first column.
    expect(centre(text("name of c1"))).toEqual([64, 33]);
    expect(centre(text("name of r1"))).toEqual([38, 53]);
  });

  it("draws headings as shapes, and a bar without its grid with its name in the middle", () => {
    const { one } = draw({
      shapes: [
        shape("hc", [48, 10, 68, 12], "g", "heading"),
        grid("g", [0, 0, 130, 100]),
        { ...bar("lost", [200, 0, 50, 20]), parent: "missing" },
      ],
      edges: [],
    });
    expect(one('[data-id="hc"] rect').getAttribute("width")).toBe("68");
    expect(centre(one('[data-id="lost"] text'))).toEqual([225, 10]);
  });
});

describe("edges", () => {
  const points = [
    [0, 0],
    [100, 0],
    [100, 100],
  ] as const;
  const drawEdge = (more: object) =>
    draw({
      shapes: [],
      edges: [
        edge(
          "e",
          "a",
          "b",
          points.map(([x, y]) => [x, y]),
          more,
        ),
      ],
    });

  it("draws the route in its look", () => {
    const look = {
      ...LOOKS.edge,
      stroke: "#c00",
      strokeWidth: 3,
      dash: [4, 3],
    };
    const route = drawEdge({ look }).one(".route");
    expect(
      attributes(route, ["d", "stroke", "stroke-width", "stroke-dasharray"]),
    ).toEqual(["M0 0 L100 0 L100 100", "#c00", "3", "4 3"]);
  });

  it.each([
    ["arrow", "none"],
    ["triangle", "#c00"],
    ["diamond", "#c00"],
    ["circle", "#c00"],
    ["hollow-triangle", "#ffffff"],
    ["hollow-diamond", "#ffffff"],
    ["hollow-circle", "#ffffff"],
  ] as const)("draws the arrowhead %s at both ends", (head, fill) => {
    const look = { ...LOOKS.edge, stroke: "#c00", start: head, end: head };
    const { one } = drawEdge({ look });
    for (const end of ["marker-start", "marker-end"]) {
      const id = one(".route").getAttribute(end)?.slice("url(#".length, -1);
      const drawn = one(`marker[id="${id ?? ""}"] path`);
      expect(drawn.getAttribute("fill")).toBe(fill);
    }
  });

  it("draws no arrowhead for none", () => {
    const look = { ...LOOKS.edge, start: "none", end: "none" };
    const { one, all } = drawEdge({ look });
    expect(attributes(one(".route"), ["marker-start", "marker-end"])).toEqual([
      null,
      null,
    ]);
    expect(all("marker")).toEqual([]);
  });

  it("draws the label at its offset from the middle", () => {
    const drawn = drawEdge({ label: label(7, -12) }).one(".edge-label text");
    expect(drawn.textContent).toBe("label");
    expect(attributes(drawn, ["x", "y"])).toEqual(["107", "-12"]);
  });
});

describe("the view of two editors on one page", () => {
  it("shares no ids", () => {
    const diagram = {
      shapes: [],
      edges: [
        edge("e", "a", "b", [
          [0, 0],
          [9, 9],
        ]),
      ],
    };
    const ids = [draw(diagram), draw(diagram)].flatMap(({ all }) =>
      all("[id]").map(({ id }) => id),
    );
    expect(ids.length).toBeGreaterThan(2);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("zoom and pan (AC-27)", () => {
  const diagram = { shapes: [shape("a", [0, 0, 40, 40])], edges: [] };

  it("draws at the given place and zoom", () => {
    const viewport = { tx: 30, ty: -5, scale: 2 };
    const { one } = draw(diagram, { viewport });
    expect(one(".viewport").getAttribute("transform")).toBe(
      "translate(30 -5) scale(2)",
    );
  });

  it("reports a new viewport for the wheel, and no edit", () => {
    const onViewport = vi.fn();
    const onEdit = vi.fn();
    const { one } = draw(diagram, { onViewport, onEdit });
    fireEvent.wheel(one("svg"), { deltaX: 3, deltaY: 8 });
    expect(onViewport).toHaveBeenCalledWith({ tx: -3, ty: -8, scale: 1 });
    fireEvent.wheel(one("svg"), {
      deltaY: -100,
      metaKey: true,
      clientX: 10,
      clientY: 20,
    });
    const zoomed = onViewport.mock.lastCall?.[0] as { scale: number };
    expect(zoomed.scale).toBeCloseTo(1.2);
    expect(onEdit).not.toHaveBeenCalled();
  });
});

describe("grid", () => {
  const diagram = { shapes: [shape("a", [0, 0, 40, 40])], edges: [] };
  const viewport = { tx: 0, ty: 0, scale: 1 };
  const editor = (more: Partial<DiagramEditorProps>) => (
    <DiagramEditor
      diagram={diagram}
      routing={ROUTING}
      selection={undefined}
      viewport={viewport}
      onSelect={ignore}
      onEdit={ignore}
      onViewport={ignore}
      {...more}
    />
  );

  it("draws the grid lines when the option is left out", () => {
    const { one, all } = draw(diagram);
    expect(all("pattern")).toHaveLength(1);
    const id = one("pattern").getAttribute("id") ?? "";
    expect(one(".background").getAttribute("fill")).toBe(`url(#${id})`);
  });

  it("draws no grid lines when hidden, and draws them again when shown", () => {
    const { container, rerender } = render(editor({ showGrid: false }));
    const background = () => container.querySelector(".background");
    expect(container.querySelectorAll("pattern")).toHaveLength(0);
    expect(background()?.getAttribute("fill")).toBe("none");
    expect(background()?.getAttribute("pointer-events")).toBe("all");
    rerender(editor({ showGrid: true }));
    const pattern = container.querySelector("pattern");
    expect(pattern).not.toBeNull();
    expect(background()?.getAttribute("fill")).toBe(
      `url(#${pattern?.id ?? ""})`,
    );
  });

  it("still takes presses on the background when hidden", () => {
    const onSelect = vi.fn();
    const selection = { kind: "shapes", ids: ["a"] } as const;
    const { container } = render(
      editor({ showGrid: false, selection, onSelect }),
    );
    const background = container.querySelector(".background");
    if (!background) throw new Error("No background");
    fireEvent.pointerDown(background, {
      button: 0,
      clientX: 200,
      clientY: 200,
    });
    fireEvent.pointerMove(window, { clientX: 260, clientY: 250 });
    expect(container.querySelector(".rubberband")).not.toBeNull();
    fireEvent.pointerUp(window, { clientX: 260, clientY: 250 });
    fireEvent.pointerDown(background, {
      button: 0,
      clientX: 300,
      clientY: 300,
    });
    fireEvent.pointerUp(window, { clientX: 300, clientY: 300 });
    expect(onSelect).toHaveBeenLastCalledWith(undefined);
  });
});

describe("theme", () => {
  const strokeOf = (element: Element) =>
    (element as SVGElement).style.getPropertyValue("stroke");

  it("draws the grid lines in the colours of --de-grid-minor and --de-grid-major, with today's as fallbacks", () => {
    const { all } = draw({ shapes: [], edges: [] });
    expect(all("pattern path").map(strokeOf)).toEqual([
      "var(--de-grid-minor, #ececec)",
      "var(--de-grid-major, #dcdcdc)",
    ]);
  });

  it("draws the selection of shapes and edges, and the handles, in the colour of --de-selection", () => {
    const selected = "var(--de-selection, #2563eb)";
    const shapes = draw(
      { shapes: [shape("a", [0, 0, 40, 40])], edges: [] },
      { selection: { kind: "shapes", ids: ["a"] } },
    );
    expect(strokeOf(shapes.one(".selection-outline"))).toBe(selected);
    cleanup();
    const edges = draw(
      {
        shapes: [shape("a", [0, 0, 40, 40]), shape("b", [100, 0, 40, 40])],
        edges: [
          edge("e", "a", "b", [
            [40, 20],
            [100, 20],
          ]),
        ],
      },
      { selection: { kind: "edge", id: "e" } },
    );
    expect(strokeOf(edges.one(".selection-outline"))).toBe(selected);
    expect(strokeOf(edges.one(".end-handle"))).toBe(selected);
    expect(
      (edges.one(".end-handle") as SVGElement).style.getPropertyValue("fill"),
    ).toBe("var(--de-handle-fill, #ffffff)");
  });

  it("scopes every rule of the stylesheet to the editor's root, so nothing leaks to the host page", () => {
    // One rule per line.
    const selectors = STYLES.split("\n").flatMap(
      (rule) => rule.split("{")[0]?.split(",") ?? [],
    );
    expect(selectors.length).toBeGreaterThan(10);
    for (const selector of selectors)
      expect(selector.trim()).toMatch(/^\.de-editor(?![\w-])/);
    expect(STYLES).not.toMatch(/--de-[\w-]+\s*:/);
  });

  it("names each --de-* property it reads in THEME_PROPERTIES", () => {
    const read = new Set(
      [...STYLES.matchAll(/var\((--de-[\w-]+)/g)].map(([, name]) => name),
    );
    for (const name of read) expect(THEME_PROPERTIES).toContain(name);
    for (const name of [
      "--de-toolbar-bg",
      "--de-grid-minor",
      "--de-grid-major",
      "--de-selection",
    ])
      expect(THEME_PROPERTIES).toContain(name);
  });
});
