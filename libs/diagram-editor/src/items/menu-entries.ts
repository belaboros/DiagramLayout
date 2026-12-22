// The lines of a menu: items, the algorithms of Layout as radio entries, and separators.
import type { MenuEntry, Placement, ShownItem } from "./types.ts";

/** A place in a list that is being built: an item or a separator, with the placement of a host item. */
export interface ItemSlot {
  id: string;
  place?: Placement;
  item: ShownItem;
}

export type Slot =
  ItemSlot | { id: string; place?: Placement; separator: true };

export function toEntries(slot: Slot): MenuEntry[] {
  if ("separator" in slot) return [{ type: "separator" }];
  const { item } = slot;
  if (item.kind !== "split" || item.options) return [{ type: "item", item }];
  return (item.choices ?? []).map((choice) => ({
    type: "choice",
    item,
    choice,
    checked: choice.value === item.value,
  }));
}

/** Without separators at the start, at the end or next to each other. */
export function tidy(entries: readonly MenuEntry[]): MenuEntry[] {
  const kept: MenuEntry[] = [];
  for (const entry of entries) {
    const isRepeat = kept.length === 0 || kept.at(-1)?.type === "separator";
    if (entry.type !== "separator" || !isRepeat) kept.push(entry);
  }
  if (kept.at(-1)?.type === "separator") kept.pop();
  return kept;
}
