// The items of Layout Nodes (spec 0007, FR-1, FR-3, FR-15). They only exist if the host gives a `nodeLayouter`.
import type { NodeLayoutOptions } from "../node-layout/types.ts";
import {
  BUILT_IN_IDS,
  BUILT_IN_MENUS,
  BUILT_INS,
  TOOLBAR_ORDER,
} from "./built-ins.ts";
import type {
  BuiltInItem,
  BuiltInMenu,
  ItemChoice,
  ItemOptions,
} from "./types.ts";

export const LAYOUT_NODES = "layout-nodes";

/** One group of the option menu. */
interface OptionItem extends BuiltInItem {
  kind: "picker";
  key: keyof NodeLayoutOptions;
  choices: readonly ItemChoice[];
}

const CONTENT: readonly ItemChoice[] = [
  { value: "keep", label: "Do not change" },
  { value: "relayout", label: "Re-layout" },
];

export const OPTION_ITEMS: readonly OptionItem[] = [
  {
    id: "layout-nodes-direction",
    kind: "picker",
    label: "Direction",
    key: "direction",
    choices: [
      { value: "auto", label: "Automatic" },
      { value: "down", label: "Down" },
      { value: "right", label: "Right" },
      { value: "up", label: "Up" },
      { value: "left", label: "Left" },
    ],
  },
  {
    id: "layout-nodes-edges",
    kind: "picker",
    label: "Edges",
    key: "edges",
    choices: [
      { value: "rounded", label: "Right-angled, rounded bends" },
      { value: "sharp", label: "Right-angled, sharp bends" },
    ],
  },
  {
    id: "layout-nodes-frames",
    kind: "picker",
    label: "Frame content",
    key: "frames",
    choices: CONTENT,
  },
  {
    id: "layout-nodes-grids",
    kind: "picker",
    label: "Grid content",
    key: "grids",
    choices: CONTENT,
  },
];

/** The option groups for a host that draws its own menu: the key in `NodeLayoutOptions`, and the choices in order. */
export const NODE_LAYOUT_CHOICES: readonly Pick<
  OptionItem,
  "key" | "label" | "choices"
>[] = OPTION_ITEMS.map(({ key, label, choices }) => ({ key, label, choices }));

const ADDED: readonly BuiltInItem[] = [
  { id: LAYOUT_NODES, kind: "split", label: "Layout Nodes" },
  ...OPTION_ITEMS,
];

export const LAYOUT_NODES_IDS: readonly string[] = ADDED.map(({ id }) => id);

interface BuiltIns {
  items: readonly BuiltInItem[];
  ids: readonly string[];
  toolbar: readonly string[];
  menus: readonly BuiltInMenu[];
}

const WITHOUT: BuiltIns = {
  items: BUILT_INS,
  ids: BUILT_IN_IDS,
  toolbar: TOOLBAR_ORDER,
  menus: BUILT_IN_MENUS,
};

/** Before Layout Edges, in the toolbar and in the Layout menu. */
const WITH: BuiltIns = {
  items: [...ADDED, ...BUILT_INS],
  ids: [...LAYOUT_NODES_IDS, ...BUILT_IN_IDS],
  toolbar: [LAYOUT_NODES, ...TOOLBAR_ORDER],
  menus: BUILT_IN_MENUS.map((menu) =>
    menu.id === "layout"
      ? { ...menu, entries: [...LAYOUT_NODES_IDS, "-", ...menu.entries] }
      : menu,
  ),
};

/** The built-ins of an editor with these options. */
export const builtInsOf = ({ nodeLayouter }: ItemOptions): BuiltIns =>
  nodeLayouter ? WITH : WITHOUT;

/** The options with one of them changed. Throws if there is no such choice. */
export function withChoice(
  options: NodeLayoutOptions,
  id: string,
  value: unknown,
): NodeLayoutOptions {
  const item = OPTION_ITEMS.find((one) => one.id === id);
  if (!item?.choices.some((choice) => choice.value === value))
    throw new Error(`"${String(value)}" is not a choice of "${id}"`);
  return { ...options, [item.key]: value };
}
