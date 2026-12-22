// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/preact";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createEditor,
  type EditorOptions,
} from "../src/controller/create-editor.ts";
import { Editor } from "../src/editor.tsx";
import type { Diagram, HostItem } from "../src/index.ts";
import { shape } from "./support.ts";

const DIAGRAM: Diagram = {
  shapes: [shape("a", [0, 0, 40, 40]), shape("b", [100, 0, 40, 40])],
  edges: [],
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function show(options: EditorOptions = {}) {
  const editor = createEditor({ diagram: DIAGRAM, ...options });
  const drawn = render(<Editor editor={editor} />);
  return { editor, ...drawn };
}

/** Keys go to the element with the focus. */
const focused = () => document.activeElement ?? document.body;

const names = (elements: Element[]) =>
  elements.map(
    (element) =>
      element.getAttribute("aria-label") ?? element.textContent.trim(),
  );

/** The items of the toolbar, by accessible name: buttons, selects and status texts. */
const toolbarNames = () =>
  names([
    ...screen
      .getByRole("toolbar")
      .querySelectorAll(
        ":scope > button, :scope > select, :scope > .de-popup > button, :scope > .de-status",
      ),
  ]);

describe("chrome (AC-7)", () => {
  it("shows a toolbar when the chrome is left out or is toolbar", () => {
    show();
    expect(screen.getAllByRole("toolbar")).toHaveLength(1);
    expect(screen.queryByRole("menubar")).toBeNull();
    cleanup();
    show({ chrome: "toolbar" });
    expect(screen.getAllByRole("toolbar")).toHaveLength(1);
  });

  it("shows no chrome with none, but still the canvas", () => {
    const { container } = show({ chrome: "none" });
    expect(screen.queryByRole("toolbar")).toBeNull();
    expect(screen.queryByRole("menubar")).toBeNull();
    expect(
      container.querySelector(".de-editor svg.diagram-editor"),
    ).not.toBeNull();
  });

  it("draws no empty toolbar when every item is hidden", () => {
    show({
      hide: [
        "layout",
        "undo",
        "redo",
        "fit",
        "zoom-out",
        "zoom-in",
        "grid",
        "copy",
        "export-svg",
      ],
    });
    expect(screen.queryByRole("toolbar")).toBeNull();
  });

  it("has its stylesheet inside its root, and the canvas in a pane", () => {
    const { container } = show();
    const root = container.querySelector(".de-editor");
    expect(root?.querySelector("style")?.textContent).toContain(".de-editor");
    expect(root?.querySelector(".de-pane svg")).not.toBeNull();
  });
});

describe("toolbar (FR-11)", () => {
  it("shows the built-ins in the tester's order, with its names", () => {
    show();
    expect(toolbarNames()).toEqual([
      "Layout Edges",
      "Choose the algorithm",
      "Undo",
      "Redo",
      "Fit",
      "Zoom out",
      "Zoom in",
      "Grid",
      "Copy for Draw.io",
      "Export SVG",
    ]);
    expect(screen.getByRole("button", { name: "Zoom in" }).textContent).toBe(
      "+",
    );
  });

  it("disables what can't be used now, and shows the grid as pressed", () => {
    show();
    const button = (name: string) => screen.getByRole("button", { name });
    expect(button("Undo")).toHaveProperty("disabled", true);
    expect(button("Fit")).toHaveProperty("disabled", false);
    expect(button("Grid").getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(button("Grid"));
    expect(button("Grid").getAttribute("aria-pressed")).toBe("false");
    cleanup();
    render(<Editor editor={createEditor()} />);
    expect(button("Fit")).toHaveProperty("disabled", true);
    expect(button("Layout Edges")).toHaveProperty("disabled", true);
    expect(button("Copy for Draw.io")).toHaveProperty("disabled", true);
  });

  it("names the shortcut in the tooltip", () => {
    show();
    const title = (name: string) =>
      screen.getByRole("button", { name }).getAttribute("title") ?? "";
    expect(title("Undo")).toMatch(/^Undo \((⌘Z|Ctrl\+Z)\)$/);
    expect(title("Grid")).toMatch(
      /^Show or hide the grid \((⌘⇧G|Ctrl\+Shift\+G)\)$/,
    );
  });

  it("runs a built-in on a click", () => {
    const { editor } = show();
    const run = vi.spyOn(editor, "run");
    fireEvent.click(screen.getByRole("button", { name: "Fit" }));
    expect(run).toHaveBeenCalledWith("fit", undefined);
  });
});

describe("Layout Edges (FR-11)", () => {
  it("lays out with the chosen algorithm from the split button's list", () => {
    const { editor } = show();
    const run = vi.spyOn(editor, "run");
    const more = screen.getByRole("button", { name: "Choose the algorithm" });
    expect(more.getAttribute("aria-haspopup")).toBe("menu");
    expect(more.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(more);
    expect(more.getAttribute("aria-expanded")).toBe("true");
    const choices = screen.getAllByRole("menuitemradio");
    expect(choices.length).toBeGreaterThan(1);
    expect(choices[0]?.getAttribute("aria-checked")).toBe("true");
    expect(document.activeElement).toBe(choices[0]);
    const second = choices[1];
    if (!second) throw new Error("Only one algorithm");
    fireEvent.click(second);
    expect(screen.queryByRole("menu")).toBeNull();
    expect(run).toHaveBeenCalledWith("layout", editor.state().algorithm);
    fireEvent.click(more);
    expect(
      screen.getAllByRole("menuitemradio")[1]?.getAttribute("aria-checked"),
    ).toBe("true");
  });

  it("closes the list on Escape, giving the focus back, and on a press elsewhere", () => {
    show();
    const more = screen.getByRole("button", { name: "Choose the algorithm" });
    fireEvent.click(more);
    fireEvent.keyDown(focused(), { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(more);
    fireEvent.click(more);
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("moves within a list with the arrow keys", () => {
    show();
    fireEvent.click(
      screen.getByRole("button", { name: "Choose the algorithm" }),
    );
    const choices = screen.getAllByRole("menuitemradio");
    fireEvent.keyDown(focused(), { key: "ArrowDown" });
    expect(document.activeElement).toBe(choices[1]);
    fireEvent.keyDown(focused(), { key: "ArrowUp" });
    fireEvent.keyDown(focused(), { key: "ArrowUp" });
    expect(document.activeElement).toBe(choices.at(-1));
  });
});

const HOST: HostItem[] = [
  { id: "open", kind: "button", label: "Open…", place: "start" },
  {
    id: "lock",
    kind: "toggle",
    label: "Lock",
    pressed: false,
    place: { after: "redo" },
  },
  {
    id: "export",
    kind: "dropdown",
    label: "Export",
    choices: [
      { value: "svg", label: "SVG" },
      { value: "png", label: "PNG" },
    ],
  },
  {
    id: "level",
    kind: "picker",
    label: "Level",
    value: "2",
    choices: [
      { value: "1", label: "Level 1" },
      { value: "2", label: "Level 2" },
    ],
  },
  {
    id: "name",
    kind: "status",
    label: "a.drawio",
    className: "file-name",
  },
];

describe("host items (AC-10, AC-11)", () => {
  it("shows one of each kind in its place", () => {
    show({ items: HOST });
    expect(toolbarNames()).toEqual([
      "Open…",
      "Layout Edges",
      "Choose the algorithm",
      "Undo",
      "Redo",
      "Lock",
      "Fit",
      "Zoom out",
      "Zoom in",
      "Grid",
      "Copy for Draw.io",
      "Export SVG",
      "Export",
      "Level",
      "a.drawio",
    ]);
    const status = document.querySelector(".de-status.file-name");
    expect(status?.textContent).toBe("a.drawio");
  });

  it("runs the button and the toggle, and reports the chosen value of the drop-down and the picker", () => {
    const actions = Object.fromEntries(
      ["open", "lock", "export", "level"].map((id) => [id, vi.fn()]),
    );
    show({
      items: HOST.map((item) => ({ ...item, action: actions[item.id] })),
    });
    fireEvent.click(screen.getByRole("button", { name: "Open…" }));
    expect(actions.open).toHaveBeenCalledWith({});
    const lock = screen.getByRole("button", { name: "Lock" });
    expect(lock.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(lock);
    expect(actions.lock).toHaveBeenCalledOnce();
    const exporting = screen.getByRole("button", { name: "Export" });
    expect(exporting.getAttribute("aria-haspopup")).toBe("menu");
    fireEvent.click(exporting);
    fireEvent.click(screen.getByRole("menuitem", { name: "PNG" }));
    expect(actions.export).toHaveBeenCalledWith({ value: "png" });
    const picker = screen.getByRole("combobox", { name: "Level" });
    expect((picker as HTMLSelectElement).value).toBe("2");
    fireEvent.change(picker, { target: { value: "1" } });
    expect(actions.level).toHaveBeenCalledWith({ value: "1" });
  });

  it("changes the shown items, not the elements, when the host changes them", () => {
    const { editor, container } = show({ items: HOST });
    const root = container.querySelector(".de-editor");
    const lock = screen.getByRole("button", { name: "Lock" });
    const picker = screen.getByRole("combobox", { name: "Level" });
    void act(() => {
      editor.setOptions({
        items: HOST.map((item) => {
          if (item.id === "lock")
            return { ...item, label: "Locked", pressed: true };
          if (item.id === "open") return { ...item, disabled: true };
          if (item.id === "level") return { ...item, value: "1" };
          if (item.id === "name") return { ...item, label: "b.drawio" };
          return item;
        }),
      });
    });
    expect(container.querySelector(".de-editor")).toBe(root);
    expect(screen.getByRole("button", { name: "Locked" })).toBe(lock);
    expect(lock.getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("button", { name: "Open…" })).toHaveProperty(
      "disabled",
      true,
    );
    expect(screen.getByRole("combobox", { name: "Level" })).toBe(picker);
    expect((picker as HTMLSelectElement).value).toBe("1");
    expect(document.querySelector(".file-name")?.textContent).toBe("b.drawio");
  });
});

describe("host texts", () => {
  it("shows host texts as plain text", () => {
    show({ items: [{ id: "x", kind: "button", label: "<b>bold</b>" }] });
    expect(
      screen.getByRole("button", { name: "<b>bold</b>" }).querySelector("b"),
    ).toBeNull();
  });
});

describe("keyboard in the toolbar (AC-21)", () => {
  const focusable = () =>
    [
      ...screen
        .getByRole("toolbar")
        .querySelectorAll<HTMLElement>("button, select"),
    ].filter((element) => !element.closest('[role="menu"]'));

  it("has one tab stop, and the arrow keys move between the enabled items", () => {
    show({ items: HOST });
    const items = focusable();
    const stops = items.filter((element) => element.tabIndex === 0);
    expect(stops).toEqual([items[0]]);
    items[0]?.focus();
    fireEvent.keyDown(focused(), { key: "ArrowRight" });
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Layout Edges" }),
    );
    expect(screen.getByRole("button", { name: "Layout Edges" }).tabIndex).toBe(
      0,
    );
    expect(items[0]?.tabIndex).toBe(-1);
    fireEvent.keyDown(focused(), { key: "ArrowRight" });
    fireEvent.keyDown(focused(), { key: "ArrowRight" });
    // Undo and Redo are disabled: skipped.
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Lock" }),
    );
    fireEvent.keyDown(focused(), { key: "End" });
    expect(document.activeElement).toBe(
      screen.getByRole("combobox", { name: "Level" }),
    );
    fireEvent.keyDown(focused(), { key: "ArrowRight" });
    expect(document.activeElement).toBe(items[0]);
    fireEvent.keyDown(focused(), { key: "ArrowLeft" });
    expect(document.activeElement).toBe(
      screen.getByRole("combobox", { name: "Level" }),
    );
    fireEvent.keyDown(focused(), { key: "Home" });
    expect(document.activeElement).toBe(items[0]);
  });

  it("gives every item an accessible name", () => {
    show({ items: HOST });
    for (const element of focusable())
      expect(
        element.getAttribute("aria-label") ?? element.textContent.trim(),
      ).toBeTruthy();
    expect(screen.getByRole("toolbar").getAttribute("aria-label")).toBeTruthy();
  });

  it("wraps onto more lines rather than cutting items off", () => {
    show();
    expect(document.querySelector("style")?.textContent).toMatch(
      /\.de-toolbar[^{]*\{[^}]*flex-wrap: wrap/,
    );
  });
});

const FILE_MENU: EditorOptions = {
  chrome: "menubar",
  items: [
    { id: "open", kind: "button", label: "Open…", menu: "file" },
    {
      id: "save",
      kind: "button",
      label: "Save…",
      menu: "file",
      shortcut: "Mod+S",
    },
    {
      id: "level",
      kind: "picker",
      label: "Level",
      menu: "view",
      value: "2",
      choices: [
        { value: "1", label: "Level 1" },
        { value: "2", label: "Level 2" },
      ],
    },
    { id: "state", kind: "status", label: "● unsaved" },
  ],
};

const bar = () => screen.getByRole("menubar");
const menuNames = () =>
  [...bar().querySelectorAll(":scope > .de-popup > button")].map(
    (button) => button.textContent,
  );
const openMenu = (name: string) => {
  fireEvent.click(screen.getByRole("menuitem", { name }));
  return screen.getByRole("menu", { name });
};
const entryNames = (menu: HTMLElement) =>
  [...menu.querySelectorAll(":scope > .de-menu-entry > button")].map(
    (button) => button.firstElementChild?.textContent,
  );

describe("menu bar (AC-12)", () => {
  it("shows File, Edit, View, Layout in order, and the status text at the end", () => {
    show(FILE_MENU);
    expect(screen.queryByRole("toolbar")).toBeNull();
    expect(menuNames()).toEqual(["File", "Edit", "View", "Layout"]);
    expect(bar().lastElementChild?.textContent).toBe("● unsaved");
    expect(bar().lastElementChild?.classList.contains("de-status")).toBe(true);
  });

  it("has the built-in entries, separators and the shortcuts", () => {
    show(FILE_MENU);
    const edit = openMenu("Edit");
    expect(entryNames(edit)).toEqual([
      "Undo",
      "Redo",
      "Select all",
      "Copy for Draw.io",
    ]);
    expect(edit.querySelectorAll('[role="separator"]')).toHaveLength(1);
    const undo = screen.getByRole("menuitem", { name: "Undo" });
    expect(undo.querySelector(".de-shortcut")?.textContent).toMatch(
      /^(⌘Z|Ctrl\+Z)$/,
    );
    expect(undo.getAttribute("aria-keyshortcuts")).toMatch(
      /^(Meta|Control)\+Z$/,
    );
    fireEvent.keyDown(focused(), { key: "Escape" });
    expect(entryNames(openMenu("File"))).toEqual([
      "Export SVG",
      "Open…",
      "Save…",
    ]);
    const save = screen.getByRole("menuitem", { name: "Save…" });
    expect(save.querySelector(".de-shortcut")?.textContent).toMatch(
      /^(⌘S|Ctrl\+S)$/,
    );
  });

  it("checks Grid when the grid is shown, and marks the algorithm and the picker's value", () => {
    const { editor } = show(FILE_MENU);
    const view = openMenu("View");
    expect(entryNames(view)).toEqual([
      "Fit",
      "Zoom in",
      "Zoom out",
      "Grid",
      "Level",
    ]);
    const grid = screen.getByRole("menuitemcheckbox", { name: "Grid" });
    expect(grid.getAttribute("aria-checked")).toBe("true");
    const level = screen.getByRole("menuitem", { name: "Level" });
    expect(level.getAttribute("aria-haspopup")).toBe("menu");
    fireEvent.click(level);
    const levels = screen.getByRole("menu", { name: "Level" });
    expect(
      [...levels.querySelectorAll('[aria-checked="true"]')].map(
        (entry) => entry.textContent,
      ),
    ).toEqual(["Level 2"]);
    fireEvent.click(grid);
    expect(editor.state().grid).toBe(false);
    openMenu("View");
    expect(
      screen
        .getByRole("menuitemcheckbox", { name: "Grid" })
        .getAttribute("aria-checked"),
    ).toBe("false");
    fireEvent.keyDown(focused(), { key: "Escape" });
    const layout = openMenu("Layout");
    const checked = [
      ...layout.querySelectorAll('[role="menuitemradio"][aria-checked="true"]'),
    ];
    expect(checked).toHaveLength(1);
    expect(screen.getAllByRole("menuitemradio")[0]).toBe(checked[0]);
  });
});

describe("menu bar entries (AC-12)", () => {
  it("runs the chosen entry, with the value for a submenu, and closes", () => {
    const actions = { save: vi.fn(), level: vi.fn() };
    const { editor } = show({
      ...FILE_MENU,
      items: FILE_MENU.items?.map((item) =>
        item.id === "save" || item.id === "level"
          ? { ...item, action: actions[item.id] }
          : item,
      ),
    });
    const run = vi.spyOn(editor, "run");
    openMenu("File");
    fireEvent.click(screen.getByRole("menuitem", { name: "Save…" }));
    expect(actions.save).toHaveBeenCalledOnce();
    expect(screen.queryByRole("menu")).toBeNull();
    openMenu("View");
    fireEvent.click(screen.getByRole("menuitem", { name: "Level" }));
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Level 1" }));
    expect(actions.level).toHaveBeenCalledWith({ value: "1" });
    openMenu("Layout");
    const second = screen.getAllByRole("menuitemradio")[1];
    if (!second) throw new Error("Only one algorithm");
    fireEvent.click(second);
    expect(run).toHaveBeenLastCalledWith("layout", editor.state().algorithm);
    expect(editor.state().algorithm).not.toBe("center-to-center");
  });

  it("leaves out a hidden menu and draws no empty menu bar", () => {
    show({ ...FILE_MENU, hide: ["view"] });
    expect(menuNames()).toEqual(["File", "Edit", "Layout"]);
    cleanup();
    show({ chrome: "menubar", hide: ["file", "edit", "view", "layout"] });
    expect(screen.queryByRole("menubar")).toBeNull();
  });
});

describe("keyboard in the menu bar (AC-21)", () => {
  it("opens a menu with Enter or the down arrow, moves in it, and closes it with Escape", () => {
    show(FILE_MENU);
    const file = screen.getByRole("menuitem", { name: "File" });
    expect(file.tabIndex).toBe(0);
    file.focus();
    fireEvent.keyDown(focused(), { key: "ArrowDown" });
    expect(file.getAttribute("aria-expanded")).toBe("true");
    expect(document.activeElement).toBe(
      screen.getByRole("menuitem", { name: "Export SVG" }),
    );
    fireEvent.keyDown(focused(), { key: "ArrowDown" });
    expect(document.activeElement).toBe(
      screen.getByRole("menuitem", { name: "Open…" }),
    );
    fireEvent.keyDown(focused(), { key: "ArrowDown" });
    expect(document.activeElement).toBe(
      screen.getByRole("menuitem", { name: "Save…" }),
    );
    fireEvent.keyDown(focused(), { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(file);
    fireEvent.keyDown(focused(), { key: "Enter" });
    expect(screen.getByRole("menu", { name: "File" })).not.toBeNull();
  });

  it("moves between the menus with the left and right arrows, open or closed", () => {
    show(FILE_MENU);
    const file = screen.getByRole("menuitem", { name: "File" });
    file.focus();
    fireEvent.keyDown(focused(), { key: "ArrowRight" });
    expect(document.activeElement).toBe(
      screen.getByRole("menuitem", { name: "Edit" }),
    );
    fireEvent.keyDown(focused(), { key: "ArrowDown" });
    expect(screen.getByRole("menu", { name: "Edit" })).not.toBeNull();
    fireEvent.keyDown(focused(), { key: "ArrowRight" });
    expect(screen.queryByRole("menu", { name: "Edit" })).toBeNull();
    expect(screen.getByRole("menu", { name: "View" })).not.toBeNull();
    fireEvent.keyDown(focused(), { key: "ArrowLeft" });
    fireEvent.keyDown(focused(), { key: "ArrowLeft" });
    expect(screen.getByRole("menu", { name: "File" })).not.toBeNull();
    fireEvent.keyDown(focused(), { key: "ArrowLeft" });
    expect(screen.getByRole("menu", { name: "Layout" })).not.toBeNull();
  });

  it("opens a submenu with the right arrow and closes it with the left one", () => {
    show(FILE_MENU);
    openMenu("View");
    const level = screen.getByRole("menuitem", { name: "Level" });
    level.focus();
    fireEvent.keyDown(focused(), { key: "ArrowRight" });
    expect(document.activeElement?.textContent).toBe("Level 1");
    fireEvent.keyDown(focused(), { key: "ArrowLeft" });
    expect(screen.queryByRole("menu", { name: "Level" })).toBeNull();
    expect(document.activeElement).toBe(level);
    expect(screen.getByRole("menu", { name: "View" })).not.toBeNull();
  });

  it("gives every entry an accessible name", () => {
    show(FILE_MENU);
    for (const name of ["File", "Edit", "View", "Layout"]) {
      const menu = openMenu(name);
      for (const entry of menu.querySelectorAll("button"))
        expect(entry.textContent.trim()).toBeTruthy();
      fireEvent.keyDown(focused(), { key: "Escape" });
    }
  });
});

describe("context menu (AC-15)", () => {
  const rightClick = (element: Element, [x, y]: readonly [number, number]) => {
    fireEvent.pointerDown(element, { button: 2, clientX: x, clientY: y });
    fireEvent.pointerUp(window, { button: 2, clientX: x, clientY: y });
  };
  const menuNames = () =>
    screen.getAllByRole("menuitem").map((item) => item.textContent);

  it("offers Copy and the host's shape items; a host item gets the shape's id", () => {
    const action = vi.fn();
    const { editor, container } = show({
      contextMenu: {
        shape: [{ id: "info", kind: "button", label: "Info", action }],
      },
    });
    const shapeA = container.querySelector('[data-id="a"] rect');
    if (!shapeA) throw new Error("No shape");
    rightClick(shapeA, [10, 10]);
    expect(editor.selection()).toEqual(["a"]);
    expect(screen.getByRole("menu", { name: "Context menu" })).toBeTruthy();
    expect(menuNames()[0]).toContain("Copy for Draw.io");
    fireEvent.click(screen.getByRole("menuitem", { name: "Info" }));
    expect(action).toHaveBeenCalledWith({ id: "a" });
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("offers Select all, Fit and the host's canvas items; a host item gets the point", () => {
    const action = vi.fn();
    const { container } = show({
      contextMenu: {
        canvas: [{ id: "add", kind: "button", label: "Add here", action }],
      },
    });
    const background = container.querySelector(".background");
    if (!background) throw new Error("No canvas");
    rightClick(background, [300, 200]);
    expect(
      menuNames().map((name) => name.replace(/[⌘^].*|Ctrl.*/, "")),
    ).toEqual(["Select all", "Fit", "Add here"]);
    fireEvent.click(screen.getByRole("menuitem", { name: "Add here" }));
    const [[context]] = action.mock.calls as [[{ point: number[] }]];
    expect(context.point).toHaveLength(2);
  });

  it("closes with Escape without effect, and gives the focus back to the canvas", () => {
    const action = vi.fn();
    const { container } = show({
      contextMenu: {
        canvas: [{ id: "add", kind: "button", label: "Add here", action }],
      },
    });
    const background = container.querySelector(".background");
    if (!background) throw new Error("No canvas");
    rightClick(background, [300, 200]);
    fireEvent.keyDown(focused(), { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();
    expect(action).not.toHaveBeenCalled();
    expect(focused().tagName.toLowerCase()).toBe("svg");
  });

  it("closes on a press elsewhere, and opens no menu when every item is hidden", () => {
    const { container } = show({ hide: ["copy"] });
    const shapeA = container.querySelector('[data-id="a"] rect');
    const background = container.querySelector(".background");
    if (!shapeA || !background) throw new Error("Nothing drawn");
    rightClick(background, [300, 200]);
    expect(screen.getByRole("menu")).toBeTruthy();
    fireEvent.pointerDown(document.body, { button: 0 });
    expect(screen.queryByRole("menu")).toBeNull();
    rightClick(shapeA, [10, 10]);
    expect(screen.queryByRole("menu")).toBeNull();
  });
});

describe("shortcuts of <Editor> (AC-13, AC-14)", () => {
  it("selects all with Ctrl+A on the canvas (not a Mac)", () => {
    const { editor, container } = show();
    const svg = container.querySelector("svg");
    if (!svg) throw new Error("No canvas");
    fireEvent.pointerDown(svg);
    fireEvent.keyDown(svg, { key: "a", ctrlKey: true });
    expect(editor.selection()).toEqual(["a", "b"]);
  });

  it("runs only the host's item when it takes Cmd/Ctrl+A, also on the canvas", () => {
    const action = vi.fn();
    const { editor, container } = show({
      items: [
        {
          id: "mine",
          kind: "button",
          label: "Mine",
          shortcut: "Mod+A",
          action,
        },
      ],
    });
    const svg = container.querySelector("svg");
    if (!svg) throw new Error("No canvas");
    fireEvent.keyDown(svg, { key: "a", ctrlKey: true });
    expect(action).toHaveBeenCalledTimes(1);
    expect(editor.selection()).toEqual([]);
  });

  it("turns its shortcuts off when it is removed", () => {
    const { editor, unmount } = show();
    editor.session.edit((diagram) => ({ ...diagram }));
    unmount();
    fireEvent.keyDown(document.body, {
      key: "z",
      ctrlKey: true,
      metaKey: true,
    });
    expect(editor.state().session.canUndo).toBe(true);
  });
});
