import { afterEach, describe, expect, it, vi } from "vitest";
import { resolveItems, type ItemState } from "../src/items/resolve.ts";
import type { HostItem, MenuEntry, ShownMenu } from "../src/items/types.ts";

const STATE: ItemState = {
  hasDiagram: true,
  hasShapes: true,
  canUndo: true,
  canRedo: false,
  grid: true,
  algorithm: "b",
  algorithms: [
    { value: "a", label: "Alpha" },
    { value: "b", label: "Beta" },
  ],
};

const button = (id: string, more: Partial<HostItem> = {}): HostItem => ({
  id,
  kind: "button",
  label: id,
  ...more,
});

const ids = (items: readonly { id: string }[]) => items.map(({ id }) => id);
function entryId(entry: MenuEntry): string {
  if (entry.type === "separator") return "-";
  if (entry.type === "choice") return `${entry.item.id}:${entry.choice.value}`;
  return entry.item.id;
}
const entryIds = (entries: readonly MenuEntry[]) => entries.map(entryId);
const menu = (menus: readonly ShownMenu[], id: string) =>
  menus.find((one) => one.id === id);

afterEach(() => {
  vi.restoreAllMocks();
});

describe("states of the built-ins (AC-8)", () => {
  it("disables undo, redo and the diagram items as the tester did", () => {
    const { toolbar } = resolveItems({}, STATE);
    const disabled = (id: string) => toolbar.find((i) => i.id === id)?.disabled;
    expect(disabled("undo")).toBe(false);
    expect(disabled("redo")).toBe(true);
    const empty = resolveItems(
      {},
      { ...STATE, hasDiagram: false, hasShapes: false },
    ).toolbar;
    for (const id of [
      "layout",
      "fit",
      "zoom-in",
      "zoom-out",
      "copy",
      "export-svg",
    ])
      expect(empty.find((i) => i.id === id)?.disabled).toBe(true);
    expect(empty.find((i) => i.id === "grid")?.disabled).toBe(false);
  });

  it("export-svg is disabled without shapes (spec 0006, AC-2)", () => {
    const disabled = (state: ItemState) =>
      resolveItems({}, state).toolbar.find((i) => i.id === "export-svg")
        ?.disabled;
    expect(disabled({ ...STATE, hasShapes: false })).toBe(true);
    expect(disabled(STATE)).toBe(false);
  });

  it("presses Grid when it is shown and offers the algorithms on Layout", () => {
    const { toolbar } = resolveItems({}, STATE);
    expect(toolbar.find((i) => i.id === "grid")?.pressed).toBe(true);
    expect(toolbar.find((i) => i.id === "layout")).toMatchObject({
      value: "b",
      choices: STATE.algorithms,
    });
  });
});

describe("hide (AC-9)", () => {
  it("takes a hidden item out of the toolbar, its menu and the context menu", () => {
    const toolbar = resolveItems({ hide: ["copy"] }, STATE).toolbar;
    expect(ids(toolbar)).not.toContain("copy");
    const { menus, context } = resolveItems(
      { chrome: "menubar", hide: ["copy"] },
      STATE,
    );
    expect(entryIds(menu(menus, "edit")?.entries ?? [])).toEqual([
      "undo",
      "redo",
      "-",
      "select-all",
    ]);
    expect(context.shape).toEqual([]);
    expect(context.edge).toEqual([]);
  });

  it("removes a hidden menu from the menu bar", () => {
    const { menus } = resolveItems(
      { chrome: "menubar", hide: ["view"] },
      STATE,
    );
    expect(ids(menus)).toEqual(["file", "edit", "layout"]);
  });

  it("drops separators that would be first, last or doubled", () => {
    const { menus } = resolveItems(
      { chrome: "menubar", hide: ["undo", "redo", "grid"] },
      STATE,
    );
    expect(entryIds(menu(menus, "edit")?.entries ?? [])).toEqual([
      "select-all",
      "copy",
    ]);
    expect(entryIds(menu(menus, "view")?.entries ?? [])).toEqual([
      "fit",
      "zoom-in",
      "zoom-out",
    ]);
  });

  it("leaves hidden items out of the list of active items", () => {
    const { active } = resolveItems({ hide: ["undo"] }, STATE);
    expect(ids(active)).not.toContain("undo");
    expect(ids(active)).toContain("redo");
  });
});

describe("placement (AC-11)", () => {
  it("puts items after redo and at the start, others at the end", () => {
    const items = [
      button("save", { place: { after: "redo" } }),
      button("open", { place: "start" }),
      button("new", { place: "start" }),
      button("last"),
      button("pre", { place: { before: "fit" } }),
    ];
    expect(ids(resolveItems({ items }, STATE).toolbar)).toEqual([
      "open",
      "new",
      "layout",
      "undo",
      "redo",
      "save",
      "pre",
      "fit",
      "zoom-out",
      "zoom-in",
      "grid",
      "copy",
      "export-svg",
      "last",
    ]);
  });

  it("puts a host item into a menu, its own or built-in", () => {
    const { menus, bar } = resolveItems(
      {
        chrome: "menubar",
        items: [
          button("open", { menu: "file", shortcut: "Mod+O" }),
          button("save", { menu: "file" }),
          button("tidy", { menu: "edit", place: { after: "redo" } }),
          button("loose"),
        ],
      },
      STATE,
    );
    expect(ids(menus)).toEqual(["file", "edit", "view", "layout"]);
    expect(entryIds(menu(menus, "file")?.entries ?? [])).toEqual([
      "export-svg",
      "open",
      "save",
    ]);
    expect(entryIds(menu(menus, "edit")?.entries ?? [])).toEqual([
      "undo",
      "redo",
      "tidy",
      "-",
      "select-all",
      "copy",
    ]);
    expect(ids(bar)).toEqual(["loose"]);
  });
});

describe("placement of menus and bar items (AC-11, FR-16)", () => {
  it("places host menus next to other menus", () => {
    const { menus } = resolveItems(
      {
        chrome: "menubar",
        menus: [
          { id: "help", label: "Help", place: "end" },
          { id: "tools", label: "Tools", place: { after: "view" } },
        ],
        items: [
          button("about", { menu: "help" }),
          button("x", { menu: "tools" }),
        ],
      },
      STATE,
    );
    expect(ids(menus)).toEqual([
      "file",
      "edit",
      "view",
      "tools",
      "layout",
      "help",
    ]);
  });

  it("sends an item next to an unknown or hidden id to the end, with a warning", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { toolbar } = resolveItems(
      {
        hide: ["fit"],
        items: [
          button("a", { place: { after: "nope" } }),
          button("b", { place: { before: "fit" } }),
          button("c"),
        ],
      },
      STATE,
    );
    expect(ids(toolbar).slice(-3)).toEqual(["a", "b", "c"]);
    expect(warn).toHaveBeenCalledTimes(2);
    expect(String(warn.mock.calls[0]?.[0])).toContain('"nope"');
  });

  it("sends an item of an unknown menu into the bar, with a warning", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { bar } = resolveItems(
      { chrome: "menubar", items: [button("a", { menu: "nope" })] },
      STATE,
    );
    expect(ids(bar)).toEqual(["a"]);
    expect(warn).toHaveBeenCalledOnce();
  });

  it("shows status items at the end of the menu bar", () => {
    const status: HostItem = { id: "name", kind: "status", label: "a.drawio" };
    const result = resolveItems(
      { chrome: "menubar", items: [status, button("b")] },
      STATE,
    );
    expect(ids(result.status)).toEqual(["name"]);
    expect(ids(result.bar)).toEqual(["b"]);
  });
});

describe("the layout menu (FR-15)", () => {
  it("has one entry per algorithm, the current one checked", () => {
    const { menus } = resolveItems({ chrome: "menubar" }, STATE);
    const entries = menu(menus, "layout")?.entries ?? [];
    expect(entryIds(entries)).toEqual(["layout:a", "layout:b"]);
    expect(
      entries.map((entry) => entry.type === "choice" && entry.checked),
    ).toEqual([false, true]);
  });
});

describe("duplicate ids (edge case)", () => {
  it("throws, naming the id, for a host item with a built-in id", () => {
    expect(() => resolveItems({ items: [button("undo")] }, STATE)).toThrow(
      /"undo"/,
    );
  });

  it("throws for two host items, two menus or a menu with a built-in id", () => {
    expect(() =>
      resolveItems({ items: [button("a"), button("a")] }, STATE),
    ).toThrow(/"a"/);
    expect(() =>
      resolveItems({ menus: [{ id: "edit", label: "Mine" }] }, STATE),
    ).toThrow(/"edit"/);
    expect(() =>
      resolveItems({ menus: [{ id: "file", label: "Mine" }] }, STATE),
    ).toThrow(/"file"/);
    expect(() =>
      resolveItems({ items: [button("export-svg")] }, STATE),
    ).toThrow(/"export-svg"/);
    expect(() =>
      resolveItems(
        { contextMenu: { canvas: [button("c"), button("c")] } },
        STATE,
      ),
    ).toThrow(/"c"/);
  });
});

describe("empty chrome (edge case)", () => {
  it("has no toolbar items, menus or bar items when everything is hidden", () => {
    const hide = [
      "layout",
      "undo",
      "redo",
      "select-all",
      "copy",
      "export-svg",
      "fit",
      "zoom-in",
      "zoom-out",
      "grid",
    ];
    expect(resolveItems({ hide }, STATE).toolbar).toEqual([]);
    const result = resolveItems({ chrome: "menubar", hide }, STATE);
    expect(result.menus).toEqual([]);
    expect(result.bar).toEqual([]);
    expect(result.status).toEqual([]);
  });

  it("shows no chrome items for chrome none", () => {
    const result = resolveItems({ chrome: "none" }, STATE);
    expect(result.toolbar).toEqual([]);
    expect(result.menus).toEqual([]);
    expect(ids(result.active)).toContain("undo");
  });
});

describe("Export SVG and the File menu (spec 0006, AC-1)", () => {
  it("follows Copy for Draw.io in the toolbar", () => {
    expect(ids(resolveItems({}, STATE).toolbar).slice(-2)).toEqual([
      "copy",
      "export-svg",
    ]);
  });

  it("is in the File menu, the first built-in menu, and in no context menu", () => {
    const { menus, context } = resolveItems({ chrome: "menubar" }, STATE);
    expect(ids(menus)[0]).toBe("file");
    expect(entryIds(menu(menus, "file")?.entries ?? [])).toEqual([
      "export-svg",
    ]);
    for (const items of Object.values(context))
      expect(ids(items)).not.toContain("export-svg");
  });

  it("is gone with hide export-svg, and the File menu with hide file", () => {
    expect(
      ids(resolveItems({ hide: ["export-svg"] }, STATE).toolbar),
    ).not.toContain("export-svg");
    const hidden = resolveItems(
      { chrome: "menubar", hide: ["export-svg"] },
      STATE,
    );
    expect(ids(hidden.menus)).not.toContain("file");
    const noFile = resolveItems({ chrome: "menubar", hide: ["file"] }, STATE);
    expect(ids(noFile.menus)).toEqual(["edit", "view", "layout"]);
    expect(ids(noFile.active)).toContain("export-svg");
  });
});

describe("context menus (FR-20)", () => {
  it("has the built-ins and the host's items per target", () => {
    const { context } = resolveItems(
      {
        contextMenu: {
          shape: [button("inspect")],
          canvas: [button("add")],
        },
      },
      STATE,
    );
    expect(ids(context.shape)).toEqual(["copy", "inspect"]);
    expect(ids(context.edge)).toEqual(["copy"]);
    expect(ids(context.canvas)).toEqual(["select-all", "fit", "add"]);
  });
});

describe("host items' state (FR-13)", () => {
  it("carries label, pressed, disabled, value and className through", () => {
    const item: HostItem = {
      id: "level",
      kind: "picker",
      label: "Level",
      disabled: true,
      value: "2",
      choices: [{ value: "2", label: "Two" }],
      className: "level",
    };
    const shown = resolveItems({ items: [item] }, STATE).toolbar.at(-1);
    expect(shown).toMatchObject({
      id: "level",
      kind: "picker",
      disabled: true,
      value: "2",
      className: "level",
      builtIn: false,
    });
  });
});
