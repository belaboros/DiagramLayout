// Checks the host's items before anything is shown (spec 0003, edge case "an id that already exists").
import { BUILT_IN_MENU_IDS } from "./built-ins.ts";
import { builtInsOf } from "./layout-nodes.ts";
import type { ItemOptions } from "./types.ts";

function checkUnique(
  ids: readonly string[],
  taken: readonly string[],
  what: string,
) {
  const seen = new Set(taken);
  for (const id of ids) {
    if (seen.has(id))
      throw new Error(
        `The ${what} id "${id}" is used twice; ids must be unique`,
      );
    seen.add(id);
  }
}

/** Throws an error naming the id if a host item or menu has an id that is already taken. */
export function validateItems(options: ItemOptions): void {
  const { items = [], menus = [], contextMenu = {} } = options;
  const builtInIds = builtInsOf(options).ids;
  checkUnique(
    items.map(({ id }) => id),
    builtInIds,
    "item",
  );
  checkUnique(
    menus.map(({ id }) => id),
    BUILT_IN_MENU_IDS,
    "menu",
  );
  for (const list of [contextMenu.shape, contextMenu.edge, contextMenu.canvas])
    checkUnique(
      (list ?? []).map(({ id }) => id),
      builtInIds,
      "context menu item",
    );
}
