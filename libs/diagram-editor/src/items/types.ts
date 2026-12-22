// The items of the toolbar, menu bar and context menus (spec 0003, FR-11 to FR-16, FR-20).
import type { Point } from "@diagram-layout/edge-layouter";
import type { NodeLayouter } from "../node-layout/types.ts";

/** The kinds a host item can have (FR-13). */
export type ItemKind = "button" | "toggle" | "dropdown" | "picker" | "status";

/** Where a host item goes: at the start, at the end (the default), or next to another item. */
export type Placement =
  "start" | "end" | { before: string } | { after: string };

/** One choice of a drop-down or picker. */
export interface ItemChoice {
  value: string;
  label: string;
}

/**
 * What an action is told: the chosen value of a drop-down or picker, the id of the shape or edge of a context
 * menu, or the canvas point (in diagram units) of the canvas context menu.
 */
export interface ItemContext {
  value?: string;
  id?: string;
  point?: Point;
}

/** An item the host adds. Labels and texts are shown as plain text, never as HTML. */
export interface HostItem {
  id: string;
  kind: ItemKind;
  /** The accessible name, and the shown text unless there is an icon. */
  label: string;
  /** A short text shown in place of the label, such as "+". */
  icon?: string;
  tooltip?: string;
  disabled?: boolean;
  /** Toggles only. */
  pressed?: boolean;
  /** Drop-downs and pickers only. */
  choices?: readonly ItemChoice[];
  /** The current choice of a picker. */
  value?: string;
  /** Written once for both systems, such as "Mod+Shift+S" (Cmd on macOS, Ctrl elsewhere). */
  shortcut?: string;
  /** Added to the item's element, for the host's styles and tests. */
  className?: string;
  place?: Placement;
  /** Menu-bar mode: the id of the menu the item goes into. Left out, it goes into the bar itself. */
  menu?: string;
  action?: (context: ItemContext) => void;
}

/** A menu the host adds to the menu bar; host menus come before the built-in ones unless placed. */
export interface HostMenu {
  id: string;
  label: string;
  place?: Placement;
}

/** Host items for the context menus of shapes, edges and the empty canvas (FR-20). */
export interface HostContextMenu {
  shape?: readonly HostItem[];
  edge?: readonly HostItem[];
  canvas?: readonly HostItem[];
}

/** A built-in item kind; "split" is a button with a list beside it: of algorithms, or of the options of Layout Nodes. */
type BuiltInKind = "button" | "toggle" | "split" | "picker";

/** A built-in item as the library defines it, before its state is known. */
export interface BuiltInItem {
  id: string;
  kind: BuiltInKind;
  label: string;
  icon?: string;
  tooltip?: string;
  shortcut?: string;
}

/** A built-in menu: item ids in order, "-" for a separator. */
export interface BuiltInMenu {
  id: string;
  label: string;
  entries: readonly string[];
}

/** An item as it is shown now, built-in or the host's, with its state. */
export interface ShownItem {
  id: string;
  kind: ItemKind | BuiltInKind;
  label: string;
  icon?: string;
  tooltip?: string;
  disabled: boolean;
  pressed?: boolean;
  choices?: readonly ItemChoice[];
  value?: string;
  /** Layout Nodes only: pickers shown as groups in its list. */
  options?: readonly ShownItem[];
  shortcut?: string;
  className?: string;
  /** Whether the library defines it. */
  builtIn: boolean;
}

/** One line of a menu. */
export type MenuEntry =
  | { type: "item"; item: ShownItem }
  /** One choice of an item, shown as a radio entry (the Layout menu's algorithms). */
  | {
      type: "choice";
      item: ShownItem;
      choice: ItemChoice;
      checked: boolean;
    }
  | { type: "separator" };

export interface ShownMenu {
  id: string;
  label: string;
  entries: readonly MenuEntry[];
}

/** What can be right-clicked. */
export type ContextTarget = "shape" | "edge" | "canvas";

/** How the editor is framed. */
export type Chrome = "toolbar" | "menubar" | "none";

/** The part of the editor options that decides which items are shown. */
export interface ItemOptions {
  /** Left out: a toolbar. */
  chrome?: Chrome;
  /** Ids of built-in items or built-in menus. */
  hide?: readonly string[];
  items?: readonly HostItem[];
  menus?: readonly HostMenu[];
  contextMenu?: HostContextMenu;
  /** Places the nodes for Layout Nodes, for example `elkLayouter()`. Left out, there is no such item (ADR-1013). */
  nodeLayouter?: NodeLayouter;
}
