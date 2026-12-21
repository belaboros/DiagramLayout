import { afterEach, describe, expect, it, vi } from "vitest";
import { createEditor } from "../src/controller/create-editor.ts";
import {
  fitView,
  layOutAll,
  zoomAt,
  ZOOM_FACTOR,
  type Diagram,
} from "../src/index.ts";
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
