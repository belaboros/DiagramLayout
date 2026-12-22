import { afterEach, describe, expect, it, vi } from "vitest";
import { createEditor } from "../src/controller/create-editor.ts";
import {
  fitView,
  layOutAll,
  zoomAt,
  ZOOM_FACTOR,
  toSvg,
  type Diagram,
  type SvgFile,
} from "../src/index.ts";
import { svgFileName } from "../src/svg/file-name.ts";
import { edge, IMPROVED, shape } from "./support.ts";

const DIAGRAM: Diagram = {
  shapes: [shape("a", [0, 0, 40, 40]), shape("b", [200, 0, 40, 40])],
  edges: [
    edge("e", "a", "b", [
      [40, 20],
      [120, 90],
      [200, 20],
    ]),
  ],
};
const PANE = { w: 400, h: 300 };

function opened() {
  const editor = createEditor({ diagram: DIAGRAM });
  editor.setPane(PANE);
  const commands: unknown[] = [];
  const errors: unknown[] = [];
  editor.on("command", (event) => commands.push(event));
  editor.on("error", (event) => errors.push(event));
  return { editor, commands, errors };
}

function stubClipboard(write: (text: string) => Promise<void>) {
  vi.stubGlobal("navigator", { clipboard: { writeText: write } });
  return write;
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("built-ins (AC-8)", () => {
  it("undoes and redoes like the session", () => {
    const { editor, commands } = opened();
    editor.run("layout", IMPROVED.algorithm);
    expect(editor.run("undo")).toBe(true);
    expect(editor.diagram()).toBe(DIAGRAM);
    expect(editor.run("redo")).toBe(true);
    expect(editor.diagram()).toEqual(layOutAll(DIAGRAM, IMPROVED));
    expect(commands.at(-1)).toEqual({ id: "redo", ok: true });
  });

  it("lays out with the chosen algorithm and remembers it", () => {
    const { editor, commands } = opened();
    editor.run("layout", IMPROVED.algorithm);
    expect(editor.state().algorithm).toBe(IMPROVED.algorithm);
    expect(editor.diagram()).toEqual(layOutAll(DIAGRAM, IMPROVED));
    expect(commands).toEqual([{ id: "layout", ok: true }]);
  });

  it("tells a failing layout as an error and keeps the diagram", () => {
    const { editor, commands, errors } = opened();
    expect(editor.run("layout", "no-such-algorithm")).toBe(true);
    expect(editor.diagram()).toBe(DIAGRAM);
    expect(commands).toEqual([]);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatchObject({ id: "layout" });
  });

  it("fits and zooms around the middle of the pane", () => {
    const { editor } = opened();
    editor.setViewport({ tx: 3, ty: 4, scale: 2 });
    editor.run("zoom-in");
    expect(editor.state().viewport).toEqual(
      zoomAt({ tx: 3, ty: 4, scale: 2 }, ZOOM_FACTOR, [200, 150]),
    );
    editor.run("zoom-out");
    editor.run("fit");
    expect(editor.state().viewport).toEqual(fitView(DIAGRAM, PANE));
  });

  it("toggles the grid or sets it, and tells the view", () => {
    const { editor } = opened();
    const views: boolean[] = [];
    editor.on("view", ({ grid }) => views.push(grid));
    editor.run("grid");
    editor.run("grid", false);
    editor.run("grid", true);
    expect(views).toEqual([false, true]);
  });

  it("selects all shapes", () => {
    const { editor } = opened();
    editor.run("select-all");
    expect(editor.selection()).toEqual(["a", "b"]);
  });

  it("does nothing for a disabled item, or an unknown id", () => {
    const editor = createEditor();
    const commands = vi.fn();
    editor.on("command", commands);
    for (const id of ["fit", "zoom-in", "layout", "copy", "undo", "nope"])
      expect(editor.run(id)).toBe(false);
    expect(commands).not.toHaveBeenCalled();
  });
});

describe("copy (AC-8)", () => {
  it("copies the whole diagram, or the selected shapes, and tells how many", async () => {
    const write = vi.fn((text: string) =>
      Promise.resolve(text).then(() => undefined),
    );
    stubClipboard(write);
    const { editor, commands } = opened();
    editor.run("copy");
    editor.select(["a"]);
    editor.run("copy");
    await settle();
    expect(write).toHaveBeenCalledTimes(2);
    expect(String(write.mock.calls[0]?.[0])).toContain("<mxGraphModel");
    expect(commands).toEqual([
      { id: "copy", ok: true, detail: { shapes: 2, edges: 1 } },
      { id: "copy", ok: true, detail: { shapes: 1, edges: 0 } },
    ]);
  });

  it("refuses an edge alone and an empty diagram", () => {
    const write = vi.fn(() => Promise.resolve());
    stubClipboard(write);
    const { editor, commands } = opened();
    editor.select(["e"]);
    editor.run("copy");
    editor.open({ shapes: [], edges: [] });
    editor.run("copy");
    expect(write).not.toHaveBeenCalled();
    expect(commands).toEqual([
      { id: "copy", ok: false, detail: { refused: "edge-alone" } },
      { id: "copy", ok: false, detail: { refused: "empty" } },
    ]);
  });

  it("tells a clipboard that refuses as an error", async () => {
    stubClipboard(vi.fn(() => Promise.reject(new Error("denied"))));
    const { editor, commands, errors } = opened();
    editor.run("copy");
    await settle();
    expect(commands).toEqual([]);
    expect(errors).toEqual([{ id: "copy", error: new Error("denied") }]);
  });
});

/** A page with a document whose links record what they would download. */
function stubDownload() {
  const links: { href: string; download: string; clicked: boolean }[] = [];
  const blobs = new Map<string, Blob>();
  vi.spyOn(URL, "createObjectURL").mockImplementation((blob) => {
    const url = `blob:${String(blobs.size + 1)}`;
    blobs.set(url, blob as Blob);
    return url;
  });
  vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
  const createElement = () => {
    const link = { href: "", download: "", clicked: false, style: {} };
    links.push(link);
    return {
      ...link,
      set href(value: string) {
        link.href = value;
      },
      set download(value: string) {
        link.download = value;
      },
      style: link.style,
      click: () => {
        link.clicked = true;
      },
      remove: () => undefined,
    };
  };
  vi.stubGlobal("document", {
    createElement,
    body: { appendChild: () => undefined },
  });
  /** The clicked downloads: file name, type and text. */
  const downloads = () =>
    Promise.all(
      links
        .filter(({ clicked }) => clicked)
        .map(async ({ href, download }) => {
          const blob = blobs.get(href);
          return {
            fileName: download,
            type: blob?.type,
            text: await blob?.text(),
          };
        }),
    );
  return downloads;
}

describe("the file name (spec 0006, FR-8)", () => {
  it("is diagram.svg when left out or blank, and ends in .svg", () => {
    expect(svgFileName(undefined)).toBe("diagram.svg");
    expect(svgFileName("  ")).toBe("diagram.svg");
    expect(svgFileName("report")).toBe("report.svg");
    expect(svgFileName("report.svg")).toBe("report.svg");
    expect(svgFileName("Report.SVG")).toBe("Report.SVG");
    expect(svgFileName("tree.drawio")).toBe("tree.drawio.svg");
  });
});

describe("export-svg (spec 0006)", () => {
  it("downloads diagram.svg of type image/svg+xml (AC-7)", async () => {
    const downloads = stubDownload();
    const { editor } = opened();
    expect(editor.run("export-svg")).toBe(true);
    expect(await downloads()).toEqual([
      {
        fileName: "diagram.svg",
        type: "image/svg+xml",
        text: toSvg(DIAGRAM),
      },
    ]);
  });

  it("names the file from the option, with .svg added once (AC-7)", async () => {
    const downloads = stubDownload();
    const { editor } = opened();
    editor.setOptions({ svgFileName: "report" });
    editor.run("export-svg");
    editor.setOptions({ svgFileName: "report.svg" });
    editor.run("export-svg");
    expect((await downloads()).map(({ fileName }) => fileName)).toEqual([
      "report.svg",
      "report.svg",
    ]);
  });

  it("tells the SVG: the text and name of the download (AC-8)", async () => {
    const downloads = stubDownload();
    const { editor, commands } = opened();
    editor.setOptions({ svgFileName: "report" });
    editor.run("export-svg");
    const [download] = await downloads();
    const svg: SvgFile = { text: download?.text ?? "", fileName: "report.svg" };
    expect(commands).toEqual([{ id: "export-svg", ok: true, svg }]);
  });
});

describe("export-svg without a page, empty or zoomed (spec 0006)", () => {
  it("still tells the SVG when there is no page to download in", () => {
    const { editor, commands } = opened();
    editor.run("export-svg");
    expect(commands).toEqual([
      {
        id: "export-svg",
        ok: true,
        svg: { text: toSvg(DIAGRAM), fileName: "diagram.svg" },
      },
    ]);
  });

  it("is disabled on an empty diagram, enabled with one shape (AC-2)", () => {
    const editor = createEditor({ diagram: { shapes: [], edges: [] } });
    expect(editor.run("export-svg")).toBe(false);
    editor.open({ shapes: [shape("a", [0, 0, 40, 40])], edges: [] });
    expect(editor.run("export-svg")).toBe(true);
  });

  it("gives the same text at any zoom and pan (AC-5)", () => {
    const { editor, commands } = opened();
    editor.run("export-svg");
    editor.setViewport({ tx: -130, ty: 75, scale: 0.5 });
    editor.run("export-svg");
    const texts = (commands as { svg?: SvgFile }[]).map(({ svg }) => svg?.text);
    expect(texts).toHaveLength(2);
    expect(texts[1]).toBe(texts[0]);
  });

  it("changes nothing: diagram, selection, viewport and history (AC-9)", () => {
    const { editor } = opened();
    editor.setViewport({ tx: 10, ty: 20, scale: 0.5 });
    editor.select(["a"]);
    editor.session.edit((diagram) => ({
      ...diagram,
      shapes: diagram.shapes.map((one) =>
        one.id === "a" ? { ...one, x: one.x + 20 } : one,
      ),
    }));
    const before = editor.state();
    editor.run("export-svg");
    const after = editor.state();
    expect(after.session.diagram).toBe(before.session.diagram);
    expect(after.session.selection).toBe(before.session.selection);
    expect(after.viewport).toBe(before.viewport);
    editor.run("undo");
    expect(editor.diagram()).toBe(DIAGRAM);
  });
});

describe("host items (FR-13, FR-21)", () => {
  it("runs a host item's action with the value and tells it", () => {
    const action = vi.fn();
    const { editor, commands } = opened();
    editor.setOptions({
      items: [{ id: "level", kind: "picker", label: "Level", action }],
    });
    expect(editor.run("level", "2")).toBe(true);
    expect(action).toHaveBeenCalledWith({ value: "2" });
    expect(commands).toEqual([{ id: "level", ok: true }]);
  });

  it("does not run a disabled host item", () => {
    const action = vi.fn();
    const { editor } = opened();
    editor.setOptions({
      items: [{ id: "x", kind: "button", label: "X", disabled: true, action }],
    });
    expect(editor.run("x")).toBe(false);
    expect(action).not.toHaveBeenCalled();
  });

  it("hands a throwing action to the error listener, else to reportError", () => {
    const reported = vi.fn();
    vi.stubGlobal("reportError", reported);
    const failure = new Error("host");
    const items = [
      {
        id: "x",
        kind: "button" as const,
        label: "X",
        action: () => {
          throw failure;
        },
      },
    ];
    const lone = createEditor({ items });
    expect(lone.run("x")).toBe(true);
    expect(reported).toHaveBeenCalledWith(failure);
    const { editor, errors } = opened();
    editor.setOptions({ items });
    editor.run("x");
    expect(errors).toEqual([{ id: "x", error: failure }]);
  });

  it("runs a context menu item with what was clicked", () => {
    const action = vi.fn();
    const { editor } = opened();
    editor.setOptions({
      contextMenu: {
        shape: [{ id: "inspect", kind: "button", label: "I", action }],
      },
    });
    editor.run("inspect", { id: "a" });
    expect(action).toHaveBeenCalledWith({ id: "a" });
  });
});

describe("commands (AC-16)", () => {
  it("selects by id and reports unknown ids", () => {
    const { editor } = opened();
    const selections = vi.fn();
    editor.on("selection", selections);
    expect(editor.select(["a", "zz", "b"])).toEqual({ unknown: ["zz"] });
    expect(editor.selection()).toEqual(["a", "b"]);
    expect(editor.select(["zz"])).toEqual({ unknown: ["zz"] });
    expect(editor.selection()).toEqual(["a", "b"]);
    expect(selections).toHaveBeenCalledOnce();
    editor.select(["e"]);
    expect(editor.selection()).toEqual(["e"]);
    editor.select([]);
    expect(editor.selection()).toEqual([]);
  });

  it("centres on an element at the same zoom when it fits", () => {
    const { editor } = opened();
    editor.setViewport({ tx: 0, ty: 0, scale: 2 });
    expect(editor.centreOn(["b"])).toEqual({ unknown: [] });
    // b's middle (220, 20) at the pane's middle (200, 150)
    expect(editor.state().viewport).toEqual({ tx: -240, ty: 110, scale: 2 });
  });

  it("zooms out just enough when the elements don't fit", () => {
    const { editor } = opened();
    editor.setViewport({ tx: 0, ty: 0, scale: 20 });
    editor.centreOn(["a", "e"]);
    const { scale, tx, ty } = editor.state().viewport;
    // a and e span 200 x 90; 400 - 2 * 24 = 352 wide
    expect(scale).toBeCloseTo(352 / 200);
    expect(tx + 100 * scale).toBeCloseTo(200);
    expect(ty + 45 * scale).toBeCloseTo(150);
  });

  it("changes nothing for unknown ids only", () => {
    const { editor } = opened();
    const before = editor.state().viewport;
    expect(editor.centreOn(["zz"])).toEqual({ unknown: ["zz"] });
    expect(editor.state().viewport).toBe(before);
  });
});
