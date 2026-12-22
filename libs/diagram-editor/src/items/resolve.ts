// Turns the built-ins and the host's items into what is shown now (FR-10 to FR-16, FR-20): the toolbar, the menu
// bar and the context menus, each item with its enabled, pressed and checked state.
import {
  BUILT_IN_MENUS,
  BUILT_INS,
  CONTEXT_ENTRIES,
  TOOLBAR_ORDER,
} from "./built-ins.ts";
import { tidy, toEntries, type ItemSlot, type Slot } from "./menu-entries.ts";
import { placeAll } from "./place.ts";
import type {
  BuiltInItem,
  BuiltInMenu,
  ContextTarget,
  HostItem,
  ItemChoice,
  ItemOptions,
  Placement,
  ShownItem,
  ShownMenu,
} from "./types.ts";
import { validateItems } from "./validate.ts";

/** What the built-ins' states depend on. */
export interface ItemState {
  hasDiagram: boolean;
  /** Whether the diagram has at least one shape: Export SVG needs one (spec 0006, FR-2). */
  hasShapes: boolean;
  canUndo: boolean;
  canRedo: boolean;
  grid: boolean;
  /** The id of the chosen algorithm. */
  algorithm: string;
  algorithms: readonly ItemChoice[];
}

export interface ResolvedItems {
  toolbar: readonly ShownItem[];
  /** Menu-bar mode: the menus in order, empty ones left out. */
  menus: readonly ShownMenu[];
  /** Menu-bar mode: host items without a menu, after the menus. */
  bar: readonly ShownItem[];
  /** Menu-bar mode: status texts, at the end of the bar. */
  status: readonly ShownItem[];
  context: Readonly<Record<ContextTarget, readonly ShownItem[]>>;
  /** Every item that is not hidden, whatever the chrome: the ones whose shortcuts work. */
  active: readonly ShownItem[];
}

/** Whether a built-in can't be used now, as layout-tester's controls (AC-8). */
export function builtInDisabled(id: string, state: ItemState): boolean {
  if (id === "undo") return !state.canUndo;
  if (id === "redo") return !state.canRedo;
  if (id === "grid") return false;
  if (id === "export-svg") return !state.hasShapes;
  return !state.hasDiagram;
}

function showBuiltIn(item: BuiltInItem, state: ItemState): ShownItem {
  const shown: ShownItem = {
    ...item,
    disabled: builtInDisabled(item.id, state),
    builtIn: true,
  };
  if (item.id === "grid") shown.pressed = state.grid;
  if (item.id === "layout") {
    shown.choices = state.algorithms;
    shown.value = state.algorithm;
  }
  return shown;
}

function showHost(host: HostItem): ShownItem {
  const item: ShownItem = {
    ...host,
    disabled: host.disabled ?? false,
    builtIn: false,
  };
  delete (item as Partial<HostItem>).place;
  delete (item as Partial<HostItem>).menu;
  delete (item as Partial<HostItem>).action;
  return item;
}

const hostSlot = (item: HostItem): ItemSlot => ({
  id: item.id,
  ...(item.place === undefined ? {} : { place: item.place }),
  item: showHost(item),
});

/** The built-ins that are not hidden, with their state. */
type Shown = ReadonlyMap<string, ShownItem>;

const slotsOf = (shown: Shown, ids: readonly string[]): ItemSlot[] =>
  ids.flatMap((id) => {
    const item = shown.get(id);
    return item ? [{ id, item }] : [];
  });

function toolbarOf(shown: Shown, items: readonly HostItem[]): ShownItem[] {
  const placed = placeAll(
    slotsOf(shown, TOOLBAR_ORDER),
    items.map(hostSlot),
    "end",
  );
  return placed.map(({ item }) => item);
}

function contextOf(shown: Shown, target: ContextTarget, options: ItemOptions) {
  const host = (options.contextMenu?.[target] ?? []).map(showHost);
  return [
    ...slotsOf(shown, CONTEXT_ENTRIES[target]).map(({ item }) => item),
    ...host,
  ];
}

const builtInSlots = (shown: Shown, { entries }: BuiltInMenu): Slot[] =>
  entries.flatMap((entry, index): Slot[] =>
    entry === "-"
      ? [{ id: `-${String(index)}`, separator: true }]
      : slotsOf(shown, [entry]),
  );

function menuOf(
  shown: Shown,
  menu: MenuOrder,
  items: readonly HostItem[],
): ShownMenu {
  const builtIn = BUILT_IN_MENUS.find(({ id }) => id === menu.id);
  const base: Slot[] = builtIn ? builtInSlots(shown, builtIn) : [];
  const added = items.filter((item) => item.menu === menu.id).map(hostSlot);
  const entries = tidy(placeAll<Slot>(base, added, "end").flatMap(toEntries));
  return { id: menu.id, label: menu.label, entries };
}

interface MenuOrder {
  id: string;
  label: string;
  place?: Placement;
}

/** Host items of an unknown menu go into the bar, with a warning. */
function barItems(
  items: readonly HostItem[],
  known: ReadonlySet<string>,
): HostItem[] {
  return items.filter(({ id, menu }) => {
    if (menu === undefined) return true;
    if (known.has(menu)) return false;
    console.warn(
      `"${id}" goes into the menu "${menu}", which is not shown; it goes into the bar`,
    );
    return true;
  });
}

function menuBarOf(
  shown: Shown,
  options: ItemOptions,
  hidden: ReadonlySet<string>,
) {
  const { menus = [], items = [] } = options;
  const builtIns: MenuOrder[] = BUILT_IN_MENUS.filter(
    ({ id }) => !hidden.has(id),
  );
  const order = placeAll<MenuOrder>(builtIns, menus, "start");
  const known = new Set(order.map(({ id }) => id));
  const inBar = items.filter(({ kind }) => kind !== "status");
  const all = order.map((menu) => menuOf(shown, menu, inBar));
  return {
    menus: all.filter(({ entries }) => entries.length > 0),
    bar: barItems(inBar, known).map(showHost),
    status: items.filter(({ kind }) => kind === "status").map(showHost),
  };
}

const NO_MENU_BAR = { menus: [], bar: [], status: [] };

/** Throws, naming the id, if a host item or menu reuses an id; warns for items placed next to unknown ids. */
export function resolveItems(
  options: ItemOptions,
  state: ItemState,
): ResolvedItems {
  validateItems(options);
  const hidden = new Set(options.hide ?? []);
  const visible = BUILT_INS.filter(({ id }) => !hidden.has(id));
  const shown: Shown = new Map(
    visible.map((item) => [item.id, showBuiltIn(item, state)]),
  );
  const chrome = options.chrome ?? "toolbar";
  const items = options.items ?? [];
  return {
    toolbar: chrome === "toolbar" ? toolbarOf(shown, items) : [],
    ...(chrome === "menubar" ? menuBarOf(shown, options, hidden) : NO_MENU_BAR),
    context: {
      shape: contextOf(shown, "shape", options),
      edge: contextOf(shown, "edge", options),
      canvas: contextOf(shown, "canvas", options),
    },
    active: [...shown.values(), ...items.map(showHost)],
  };
}
