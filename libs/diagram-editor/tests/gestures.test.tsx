// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from "@testing-library/preact";
import { useEffect, useState } from "preact/hooks";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createSession,
  DiagramEditor,
  type Diagram,
  type DiagramEditorProps,
  type Session,
  type Viewport,
} from "../src/index.ts";
import { label } from "./looks.ts";
import {
  boxOf,
  edge,
  edgeOf,
  frame,
  pointsOf,
  ROUTING,
  shape,
} from "./support.ts";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const diagram: Diagram = {
  shapes: [
    shape("a", [0, 0, 100, 60]),
    shape("b", [400, 0, 100, 60]),
    shape("c", [400, 300, 100, 60]),
    frame("f", [600, 0, 200, 150]),
    shape("m", [620, 20, 40, 40], "f"),
    shape("box", [600, 300, 100, 100], undefined, "container"),
  ],
  edges: [
    edge(
      "bent",
      "a",
      "b",
      [
        [100, 30],
        [250, 200],
        [400, 30],
      ],
      { label: label(0, 0) },
    ),
    edge(
      "placed",
      "a",
      "c",
      [
        [25, 60],
        [400, 330],
      ],
      { placed: { source: { side: "bottom", at: 0.25 } } },
    ),
    edge("other", "b", "c", [
      [450, 60],
      [450, 300],
    ]),
  ],
};

type OnMenu = NonNullable<DiagramEditorProps["onContextMenu"]>;

function Embedded({
  session,
  showGrid,
  onContextMenu,
}: Readonly<{
  session: Session;
  showGrid?: boolean;
  onContextMenu?: OnMenu;
}>) {
  const [state, setState] = useState(session.state());
  const [viewport, setViewport] = useState<Viewport>({
    tx: 0,
    ty: 0,
    scale: 1,
  });
  useEffect(
    () =>
      session.subscribe(() => {
        setState(session.state());
      }),
    [session],
  );
  return state.diagram ? (
    <DiagramEditor
      diagram={state.diagram}
      routing={ROUTING}
      selection={state.selection}
      viewport={viewport}
      onSelect={session.select}
      onEdit={session.edit}
      onViewport={setViewport}
      showGrid={showGrid}
      onContextMenu={onContextMenu}
    />
  ) : null;
}

type Point = readonly [x: number, y: number];
const at = ([clientX, clientY]: Point, more: object = {}) => ({
  clientX,
  clientY,
  ...more,
});

function open(showGrid?: boolean, onContextMenu?: OnMenu) {
  const session = createSession(diagram);
  const { container } = render(
    <Embedded
      session={session}
      showGrid={showGrid}
      onContextMenu={onContextMenu}
    />,
  );
  const find = (selector: string): Element => {
    const element = container.querySelector(selector);
    if (!element) throw new Error(`Nothing drawn for ${selector}`);
    return element;
  };
  const now = (): Diagram => {
    const { diagram: present } = session.state();
    if (!present) throw new Error("No diagram");
    return present;
  };
  const press = (selector: string, from: Point, keys: object = {}) =>
    fireEvent.pointerDown(find(selector), at(from, { button: 0, ...keys }));
  const move = (to: Point, keys: object = {}) =>
    fireEvent.pointerMove(window, at(to, keys));
  const drop = (to: Point, keys: object = {}) =>
    fireEvent.pointerUp(window, at(to, keys));
  const drag = (selector: string, from: Point, to: Point, keys = {}) => {
    press(selector, from, keys);
    move(to, keys);
    drop(to, keys);
  };
  const click = (selector: string, keys: object = {}) => {
    press(selector, [0, 0], keys);
    drop([0, 0], keys);
  };
  const route = (id: string) =>
    find(`[data-id="${id}"] .route`).getAttribute("d");
  const all = (selector: string) => [...container.querySelectorAll(selector)];
  return { session, find, all, now, press, move, drop, drag, click, route };
}

const A = '[data-id="a"]';

describe("selecting", () => {
  it("selects with a click, and more with Shift", () => {
    const { session, click, all } = open();
    click(A);
    expect(session.state().selection).toEqual({ kind: "shapes", ids: ["a"] });
    click('[data-id="b"]', { shiftKey: true });
    const both = { kind: "shapes", ids: ["a", "b"] };
    expect(session.state().selection).toEqual(both);
    expect(all(".shape .selection-outline")).toHaveLength(2);
    click(".background");
    expect(session.state().selection).toBeUndefined();
  });

  it("selects an edge by its line or label, and shows a handle at each end", () => {
    const { session, click, all } = open();
    click('[data-id="other"] .edge-band');
    expect(session.state().selection).toEqual({ kind: "edge", id: "other" });
    click('[data-id="bent"] .edge-label');
    expect(session.state().selection).toEqual({ kind: "edge", id: "bent" });
    const places = all(".end-handle").map((handle) => [
      handle.getAttribute("cx"),
      handle.getAttribute("cy"),
    ]);
    expect(places).toEqual([
      ["100", "30"],
      ["400", "30"],
    ]);
  });

  it("selects the shapes in a rectangle", () => {
    const { session, press, move, drop, find, all } = open();
    press(".background", [510, 400]);
    move([390, -10]);
    expect(find(".rubberband").getAttribute("width")).toBe("120");
    drop([390, -10]);
    expect(all(".rubberband")).toEqual([]);
    const { selection } = session.state();
    expect(selection).toEqual({ kind: "shapes", ids: ["b", "c"] });
  });

  it("selects nothing with Escape, and leaves Cmd/Ctrl+A to the host (a shortcut)", () => {
    const { session, click, find } = open();
    fireEvent.keyDown(find("svg"), { key: "a", ctrlKey: true });
    expect(session.state().selection).toBeUndefined();
    click(A);
    fireEvent.keyDown(find("svg"), { key: "Escape" });
    expect(session.state().selection).toBeUndefined();
  });
});

describe("dragging shapes (AC-9, AC-21)", () => {
  it("re-draws the edges before the drop, and is one undo step", () => {
    const { session, now, press, move, drop, route } = open();
    const other = route("other");
    press(A, [50, 30]);
    move([50, 90]);
    move([50, 180]);
    expect(now()).toBe(diagram);
    expect(route("bent")?.split("L")).toHaveLength(2);
    expect(route("placed")).toMatch(/^M25 210 /);
    expect(route("other")).toBe(other);
    const shown = route("bent");
    drop([50, 180]);
    expect(boxOf(now(), "a")).toEqual([0, 150, 100, 60]);
    expect(route("bent")).toBe(shown);
    session.undo();
    expect(now()).toBe(diagram);
    expect(session.state().canUndo).toBe(false);
  });

  it("moves the whole selection", () => {
    const { now, click, drag } = open();
    click(A);
    click('[data-id="b"]', { shiftKey: true });
    drag(A, [50, 30], [50, 80], { altKey: true });
    expect(boxOf(now(), "a")).toEqual([0, 50, 100, 60]);
    expect(boxOf(now(), "b")).toEqual([400, 50, 100, 60]);
    expect(pointsOf(now(), "bent")[1]).toEqual([250, 250]);
  });

  it("is a click up to 4 pixels", () => {
    const { session, drag } = open();
    drag(A, [50, 30], [54, 26]);
    expect(session.state().canUndo).toBe(false);
  });

  it.each([
    ["Escape", () => fireEvent.keyDown(window, { key: "Escape" })],
    ["the system", () => fireEvent.pointerCancel(window)],
  ])("is cancelled by %s (AC-26)", (_, cancel) => {
    const { session, now, press, move, drop, route } = open();
    const before = route("bent");
    press(A, [50, 30]);
    move([50, 180]);
    expect(route("bent")).not.toBe(before);
    cancel();
    expect(route("bent")).toBe(before);
    drop([50, 180]);
    expect(now()).toBe(diagram);
    expect(session.state().canUndo).toBe(false);
    expect(session.state().selection).toEqual({ kind: "shapes", ids: ["a"] });
  });
});

describe("snapping, keys and scrolling", () => {
  // Snapping reads the grid step, never the drawn lines (spec 0004, AC-2).
  const grids = [
    ["shown", true],
    ["hidden", false],
  ] as const;

  it.each(grids)(
    "snaps and shows guides, but not with Alt (grid %s)",
    (_, showGrid) => {
      const { now, press, move, drop, all } = open(showGrid);
      press(A, [50, 30]);
      move([63, 328]);
      expect(all(".guide").length).toBeGreaterThan(0);
      move([63, 328], { altKey: true });
      expect(all(".guide")).toEqual([]);
      drop([63, 328], { altKey: true });
      expect(boxOf(now(), "a")).toEqual([13, 298, 100, 60]);
    },
  );

  it.each(grids)("snaps to another shape (grid %s)", (_, showGrid) => {
    const { now, drag } = open(showGrid);
    drag(A, [50, 30], [63, 328]);
    expect(boxOf(now(), "a")).toEqual([10, 300, 100, 60]);
  });

  it.each(grids)(
    "doesn't snap a frame to its own members (grid %s)",
    (_, showGrid) => {
      const { now, drag } = open(showGrid);
      drag('[data-id="f"]', [700, 100], [1702, 1101]);
      expect(boxOf(now(), "f")).toEqual([1600, 1000, 200, 150]);
      expect(boxOf(now(), "m")).toEqual([1620, 1020, 40, 40]);
    },
  );

  it.each(grids)(
    "moves with the arrow keys, each press as one step (grid %s)",
    (_, showGrid) => {
      const { session, now, click, find } = open(showGrid);
      fireEvent.keyDown(find("svg"), { key: "ArrowDown" });
      expect(now()).toBe(diagram);
      click(A);
      fireEvent.keyDown(find("svg"), { key: "ArrowDown", shiftKey: true });
      fireEvent.keyDown(find("svg"), { key: "ArrowLeft" });
      expect(boxOf(now(), "a")).toEqual([-1, 10, 100, 60]);
      session.undo();
      expect(boxOf(now(), "a")).toEqual([0, 10, 100, 60]);
    },
  );

  it("scrolls at the border of the pane", () => {
    vi.useFakeTimers();
    const { now, press, move, drop, find } = open();
    const pane = { left: 0, top: 0, width: 800, height: 600 };
    vi.spyOn(find("svg"), "getBoundingClientRect").mockReturnValue(
      pane as DOMRect,
    );
    press(A, [50, 30]);
    move([50, 590]);
    vi.advanceTimersByTime(100);
    drop([50, 590], { altKey: true });
    const [, y] = boxOf(now(), "a");
    expect(y).toBe(560 + 30);
    vi.advanceTimersByTime(100);
    expect(boxOf(now(), "a")[1]).toBe(y);
  });
});

describe("dragging the end of an edge (AC-24)", () => {
  const source = '.end-handle[data-end="source"]';

  it.each<[string, Point, object, number[]]>([
    ["top", [27, -30], { side: "top", at: 0.25 }, [25, 0]],
    ["right", [140, 43], { side: "right", at: 0.75 }, [100, 45]],
    ["bottom", [53, 90], { side: "bottom", at: 0.5 }, [50, 60]],
    ["left", [-20, 17], { side: "left", at: 0.25 }, [0, 15]],
  ])("moves it to the %s and snaps", (_, to, placed, point) => {
    const { session, now, click, press, move, drop, route } = open();
    click('[data-id="bent"] .edge-band');
    press(source, [100, 30]);
    move(to);
    expect(route("bent")).toBe(`M${point.join(" ")} L250 200 L400 30`);
    expect(now()).toBe(diagram);
    drop(to);
    const {
      placed: after,
      points,
      source: from,
      target,
    } = edgeOf(now(), "bent");
    expect(after).toEqual({ source: placed });
    expect(points).toEqual([point, [250, 200], [400, 30]]);
    expect([from, target]).toEqual(["a", "b"]);
    session.undo();
    expect(now()).toBe(diagram);
  });

  it("doesn't snap with Alt", () => {
    const { now, click, drag } = open();
    click('[data-id="bent"] .edge-band');
    drag(source, [100, 30], [27, -30], { altKey: true });
    const { placed } = edgeOf(now(), "bent");
    expect(placed).toEqual({ source: { side: "top", at: 0.27 } });
  });

  it("changes nothing if the end comes back to its place", () => {
    const { session, click, press, move, drop } = open();
    click('[data-id="placed"] .edge-band');
    press(source, [25, 60]);
    move([75, 70]);
    move([25, 70]);
    drop([25, 70]);
    expect(session.state().canUndo).toBe(false);
  });
});

describe("dragging labels and frame handles", () => {
  it("moves a label", () => {
    const { now, drag } = open();
    drag('[data-id="bent"] .edge-label', [250, 200], [257, 180]);
    expect(edgeOf(now(), "bent").label).toMatchObject({ dx: 7, dy: -20 });
  });

  it("resizes a frame, but has no handles for other shapes", () => {
    const { now, click, drag, all } = open();
    click('[data-id="box"]');
    expect(all(".resize-handle")).toEqual([]);
    click('[data-id="f"]');
    expect(all(".resize-handle")).toHaveLength(8);
    drag('.resize-handle[data-handle="se"]', [800, 150], [833, 171]);
    expect(boxOf(now(), "f")).toEqual([600, 0, 233, 171]);
  });
});

describe("panning", () => {
  const place = (find: (selector: string) => Element) =>
    find(".viewport").getAttribute("transform");

  it.each([
    ["the right button", { button: 2 }],
    ["the middle button", { button: 1 }],
  ])("with %s", (_, keys) => {
    const { session, find, drag } = open();
    drag(A, [50, 30], [80, 20], keys);
    expect(place(find)).toBe("translate(30 -10) scale(1)");
    expect(session.state()).toMatchObject({
      canUndo: false,
      selection: undefined,
    });
  });

  it("with the space bar held", () => {
    const { session, find, drag } = open();
    fireEvent.keyDown(window, { key: " " });
    drag(A, [50, 30], [80, 20]);
    expect(place(find)).toBe("translate(30 -10) scale(1)");
    fireEvent.keyUp(window, { key: " " });
    drag(A, [50, 30], [50, 130]);
    expect(session.state().canUndo).toBe(true);
  });
});

describe("the context menu (AC-15)", () => {
  const RIGHT = { button: 2 };
  const withMenu = () => {
    const onMenu = vi.fn<OnMenu>();
    return { onMenu, ...open(undefined, onMenu) };
  };

  it("opens on a right click without moving, after selecting the shape", () => {
    const { session, onMenu, press, drop } = withMenu();
    void act(() => {
      session.select({ kind: "shapes", ids: ["b"] });
    });
    press(A, [50, 30], RIGHT);
    expect(onMenu).not.toHaveBeenCalled();
    drop([51, 30], RIGHT);
    expect(onMenu).toHaveBeenCalledWith({ kind: "shape", id: "a" }, [51, 30]);
    expect(session.state().selection).toEqual({ kind: "shapes", ids: ["a"] });
  });

  it("keeps a selection the shape belongs to", () => {
    const { session, onMenu, click } = withMenu();
    void act(() => {
      session.select({ kind: "shapes", ids: ["a", "b"] });
    });
    click(A, RIGHT);
    expect(onMenu).toHaveBeenCalledTimes(1);
    expect(session.state().selection).toEqual({
      kind: "shapes",
      ids: ["a", "b"],
    });
  });

  it("selects a right-clicked edge, and keeps the selection on the canvas", () => {
    const { session, onMenu, click } = withMenu();
    click('[data-id="other"] .edge-band', RIGHT);
    expect(onMenu).toHaveBeenLastCalledWith(
      { kind: "edge", id: "other" },
      [0, 0],
    );
    expect(session.state().selection).toEqual({ kind: "edge", id: "other" });
    click(".background", RIGHT);
    expect(onMenu).toHaveBeenLastCalledWith({ kind: "background" }, [0, 0]);
    expect(session.state().selection).toEqual({ kind: "edge", id: "other" });
  });

  it("opens on Ctrl and a click on a Mac", () => {
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue("Macintosh");
    const { onMenu, click } = withMenu();
    click(A, { ctrlKey: true });
    expect(onMenu).toHaveBeenCalledWith({ kind: "shape", id: "a" }, [0, 0]);
  });

  it("does not open after a right drag, which pans", () => {
    const { session, onMenu, find, drag } = withMenu();
    drag(A, [50, 30], [80, 20], RIGHT);
    expect(onMenu).not.toHaveBeenCalled();
    expect(find(".viewport").getAttribute("transform")).toBe(
      "translate(30 -10) scale(1)",
    );
    expect(session.state().selection).toBeUndefined();
  });

  it("cancels a drag first, as Escape does", () => {
    const { session, onMenu, now, press, move, drop, find } = withMenu();
    press(A, [50, 30]);
    move([50, 130]);
    fireEvent.contextMenu(find("svg"));
    drop([50, 130]);
    expect(now()).toBe(diagram);
    expect(session.state().canUndo).toBe(false);
    press(A, [50, 30]);
    move([50, 130]);
    press(A, [50, 130], RIGHT);
    fireEvent.contextMenu(find("svg"));
    drop([50, 130], RIGHT);
    expect(session.state().canUndo).toBe(false);
    expect(onMenu).toHaveBeenCalledTimes(1);
  });
});
