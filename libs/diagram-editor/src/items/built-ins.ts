// The built-in items and menus (FR-11, FR-15, FR-17). The labels are the ones of layout-tester's toolbar.
import type { BuiltInItem, BuiltInMenu, ContextTarget } from "./types.ts";

export const BUILT_INS: readonly BuiltInItem[] = [
  { id: "layout", kind: "split", label: "Layout Edges" },
  { id: "undo", kind: "button", label: "Undo", shortcut: "Mod+Z" },
  { id: "redo", kind: "button", label: "Redo", shortcut: "Mod+Shift+Z" },
  { id: "select-all", kind: "button", label: "Select all", shortcut: "Mod+A" },
  { id: "copy", kind: "button", label: "Copy for Draw.io" },
  { id: "export-svg", kind: "button", label: "Export SVG" },
  { id: "fit", kind: "button", label: "Fit" },
  { id: "zoom-in", kind: "button", label: "Zoom in", icon: "+" },
  { id: "zoom-out", kind: "button", label: "Zoom out", icon: "−" },
  {
    id: "grid",
    kind: "toggle",
    label: "Grid",
    tooltip: "Show or hide the grid",
    shortcut: "Mod+Shift+G",
  },
];

export const BUILT_IN_IDS: readonly string[] = BUILT_INS.map(({ id }) => id);

/** Select all has no button; it is in the Edit menu, the canvas context menu and on its shortcut. */
export const TOOLBAR_ORDER: readonly string[] = [
  "layout",
  "undo",
  "redo",
  "fit",
  "zoom-out",
  "zoom-in",
  "grid",
  "copy",
  "export-svg",
];

/**
 * The File menu comes first (spec 0006, FR-1); host items with `menu: "file"` follow Export SVG. The Layout menu
 * shows the algorithms of the item `layout`, one entry each.
 */
export const BUILT_IN_MENUS: readonly BuiltInMenu[] = [
  { id: "file", label: "File", entries: ["export-svg"] },
  {
    id: "edit",
    label: "Edit",
    entries: ["undo", "redo", "-", "select-all", "copy"],
  },
  {
    id: "view",
    label: "View",
    entries: ["fit", "zoom-in", "zoom-out", "-", "grid"],
  },
  { id: "layout", label: "Layout", entries: ["layout"] },
];

export const BUILT_IN_MENU_IDS: readonly string[] = BUILT_IN_MENUS.map(
  ({ id }) => id,
);

/** The built-in entries of each context menu (FR-20). */
export const CONTEXT_ENTRIES: Readonly<
  Record<ContextTarget, readonly string[]>
> = {
  shape: ["copy"],
  edge: ["copy"],
  canvas: ["select-all", "fit"],
};
