import { afterEach, describe, expect, it, vi } from "vitest";
import { createEditor, type Editor } from "../src/controller/create-editor.ts";
import { moveShapes, type Diagram } from "../src/index.ts";
import { edge, ROUTING, shape } from "./support.ts";

const DIAGRAM: Diagram = {
  shapes: [shape("a", [0, 0, 40, 40]), shape("b", [200, 0, 40, 40])],
  edges: [
    edge("e", "a", "b", [
      [40, 20],
      [200, 20],
    ]),
  ],
};

const drag = (editor: Editor) => {
  editor.session.edit((d) =>
    moveShapes(d, { ids: ["a"], dx: 0, dy: 50 }, ROUTING),
  );
};

/** Records each event of an editor, by name. */
function record(editor: Editor) {
  const log: [string, unknown][] = [];
  for (const name of ["change", "selection", "view", "command"] as const)
    editor.on(name, (event) => log.push([name, event]));
  return log;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("state (T3)", () => {
  it("holds the diagram, grid, algorithm and a fitted view once the pane has a size", () => {
    const editor = createEditor({ diagram: DIAGRAM, algorithm: "x" });
    expect(editor.diagram()).toBe(DIAGRAM);
    expect(editor.state()).toMatchObject({ grid: true, algorithm: "x" });
    expect(editor.state().viewport).toEqual({ tx: 0, ty: 0, scale: 1 });
    editor.setPane({ w: 400, h: 300 });
    expect(editor.state().viewport).toEqual({ tx: 80, ty: 130, scale: 1 });
    editor.setPane({ w: 500, h: 300 });
    expect(editor.state().viewport.tx).toBe(80);
  });

  it("takes the first registered algorithm and the grid shown by default", () => {
    const editor = createEditor();
    expect(editor.state().algorithm).toBe("center-to-center");
    expect(editor.state().grid).toBe(true);
    expect(editor.diagram()).toBeUndefined();
    expect(editor.selection()).toEqual([]);
  });

  it("fits a diagram that is opened when the pane has a size", () => {
    const editor = createEditor({ grid: false });
    editor.setPane({ w: 400, h: 300 });
    editor.open(DIAGRAM);
    expect(editor.state().viewport).toEqual({ tx: 80, ty: 130, scale: 1 });
    expect(editor.state().grid).toBe(false);
  });

  it("resolves the items with the current state", () => {
    const editor = createEditor();
    const undo = () =>
      editor.state().items.toolbar.find(({ id }) => id === "undo");
    expect(undo()?.disabled).toBe(true);
    editor.open(DIAGRAM);
    drag(editor);
    expect(undo()?.disabled).toBe(false);
  });
});

describe("setOptions (T3)", () => {
  it("changes items, grid and algorithm and tells subscribers", () => {
    const editor = createEditor();
    const listener = vi.fn();
    editor.subscribe(listener);
    editor.setOptions({
      grid: false,
      algorithm: "y",
      items: [{ id: "save", kind: "button", label: "Save" }],
    });
    expect(listener).toHaveBeenCalled();
    expect(editor.state()).toMatchObject({ grid: false, algorithm: "y" });
    expect(editor.state().items.toolbar.at(-1)?.id).toBe("save");
    editor.setOptions({ chrome: "menubar" });
    expect(editor.state().items.toolbar).toEqual([]);
    expect(editor.state().items.bar.map(({ id }) => id)).toEqual(["save"]);
  });

  it("opens a diagram given as an option", () => {
    const editor = createEditor();
    editor.setOptions({ diagram: DIAGRAM });
    expect(editor.diagram()).toBe(DIAGRAM);
  });

  it("throws for a duplicate id and keeps the options it had", () => {
    const editor = createEditor({
      items: [{ id: "a", kind: "button", label: "A" }],
    });
    expect(() => {
      editor.setOptions({
        items: [{ id: "undo", kind: "button", label: "U" }],
      });
    }).toThrow(/"undo"/);
    expect(editor.state().items.toolbar.at(-1)?.id).toBe("a");
  });

  it("throws at once for a duplicate id given to createEditor", () => {
    expect(() => createEditor({ menus: [{ id: "view", label: "V" }] })).toThrow(
      /"view"/,
    );
  });
});

describe("events (AC-17)", () => {
  it("tells drag, undo and redo once each, with the saved flag", () => {
    const editor = createEditor({ diagram: DIAGRAM });
    const changes: boolean[] = [];
    editor.on("change", ({ saved }) => changes.push(saved));
    drag(editor);
    expect(changes).toEqual([false]);
    editor.markSaved();
    editor.session.undo();
    expect(changes).toEqual([false, false]);
    editor.session.redo();
    expect(changes).toEqual([false, false, true]);
  });

  it("counts the opened diagram as saved and does not tell it as a change", () => {
    const editor = createEditor();
    const log = record(editor);
    editor.open(DIAGRAM);
    expect(log.filter(([name]) => name === "change")).toEqual([]);
    editor.session.edit(() => DIAGRAM);
    expect(log.filter(([name]) => name === "change")).toEqual([]);
  });

  it("tells a new selection once, with its ids", () => {
    const editor = createEditor({ diagram: DIAGRAM });
    const log = record(editor);
    editor.session.select({ kind: "shapes", ids: ["a"] });
    editor.session.select({ kind: "shapes", ids: ["a"] });
    expect(log).toEqual([["selection", { ids: ["a"] }]]);
    expect(editor.selection()).toEqual(["a"]);
    editor.session.select({ kind: "edge", id: "e" });
    expect(log.at(-1)).toEqual(["selection", { ids: ["e"] }]);
  });

  it("tells each change of the view or the grid", () => {
    const editor = createEditor({ diagram: DIAGRAM });
    const log = record(editor);
    const viewport = { tx: 5, ty: 6, scale: 2 };
    editor.setViewport(viewport);
    editor.setViewport(viewport);
    editor.setOptions({ grid: false });
    expect(log).toEqual([
      ["view", { viewport, grid: true }],
      ["view", { viewport, grid: false }],
    ]);
  });

  it("stops telling a listener once it is turned off", () => {
    const editor = createEditor({ diagram: DIAGRAM });
    const listener = vi.fn();
    const off = editor.on("change", listener);
    off();
    drag(editor);
    expect(listener).not.toHaveBeenCalled();
  });

  it("keeps telling the other listeners when one throws", () => {
    const reported = vi.fn();
    vi.stubGlobal("reportError", reported);
    const editor = createEditor({ diagram: DIAGRAM });
    const other = vi.fn();
    editor.on("change", () => {
      throw new Error("host");
    });
    editor.on("change", other);
    drag(editor);
    expect(other).toHaveBeenCalledOnce();
    expect(reported).toHaveBeenCalledOnce();
    vi.unstubAllGlobals();
  });
});
