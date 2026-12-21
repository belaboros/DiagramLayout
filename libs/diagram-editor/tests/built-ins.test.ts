import { describe, expect, it } from "vitest";
import {
  BUILT_IN_IDS,
  BUILT_IN_MENUS,
  BUILT_INS,
  TOOLBAR_ORDER,
} from "../src/items/built-ins.ts";

const byId = (id: string) => BUILT_INS.find((item) => item.id === id);

describe("built-in items (FR-11, FR-15)", () => {
  it("has one item for each built-in id, each id once", () => {
    expect(BUILT_IN_IDS).toEqual([
      "layout",
      "undo",
      "redo",
      "select-all",
      "copy",
      "fit",
      "zoom-in",
      "zoom-out",
      "grid",
    ]);
    expect(BUILT_INS.map(({ id }) => id)).toEqual(BUILT_IN_IDS);
  });

  it("shows the toolbar in the tester's order, without Select all", () => {
    expect(TOOLBAR_ORDER).toEqual([
      "layout",
      "undo",
      "redo",
      "fit",
      "zoom-out",
      "zoom-in",
      "grid",
      "copy",
    ]);
  });

  it("keeps the tester's labels and shortcuts (AC-8 data part)", () => {
    expect(byId("layout")).toMatchObject({
      kind: "split",
      label: "Layout Edges",
    });
    expect(byId("undo")).toMatchObject({ label: "Undo", shortcut: "Mod+Z" });
    expect(byId("redo")).toMatchObject({
      label: "Redo",
      shortcut: "Mod+Shift+Z",
    });
    expect(byId("select-all")).toMatchObject({
      label: "Select all",
      shortcut: "Mod+A",
    });
    expect(byId("grid")).toMatchObject({
      kind: "toggle",
      label: "Grid",
      shortcut: "Mod+Shift+G",
    });
    expect(byId("zoom-in")).toMatchObject({ label: "Zoom in", icon: "+" });
    expect(byId("zoom-out")).toMatchObject({ label: "Zoom out", icon: "−" });
    expect(byId("copy")).toMatchObject({ label: "Copy for Draw.io" });
    expect(byId("fit")).toMatchObject({ label: "Fit" });
  });
});

describe("built-in menus (FR-15)", () => {
  it("has the menus Edit, View and Layout with their entries", () => {
    expect(BUILT_IN_MENUS.map(({ id, label }) => [id, label])).toEqual([
      ["edit", "Edit"],
      ["view", "View"],
      ["layout", "Layout"],
    ]);
    const entries = (id: string) =>
      BUILT_IN_MENUS.find((menu) => menu.id === id)?.entries;
    expect(entries("edit")).toEqual([
      "undo",
      "redo",
      "-",
      "select-all",
      "copy",
    ]);
    expect(entries("view")).toEqual([
      "fit",
      "zoom-in",
      "zoom-out",
      "-",
      "grid",
    ]);
    expect(entries("layout")).toEqual(["layout"]);
  });

  it("gives every item an accessible name", () => {
    for (const item of BUILT_INS) expect(item.label.trim()).not.toBe("");
  });
});
