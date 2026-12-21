// Puts host items and menus between the built-in ones (FR-14).
import type { Placement } from "./types.ts";

interface Placed {
  id: string;
  place?: Placement;
}

/** The index to insert at, or -1 for the end. */
function indexFor(
  list: readonly Placed[],
  one: Placed,
  place: Placement,
): number {
  if (place === "end") return -1;
  const isAfter = typeof place === "object" && "after" in place;
  const anchor = isAfter ? place.after : (place as { before: string }).before;
  const at = list.findIndex(({ id }) => id === anchor);
  if (at >= 0) return isAfter ? at + 1 : at;
  console.warn(
    `"${one.id}" is placed next to "${anchor}", which is not shown; it goes to the end`,
  );
  return -1;
}

/**
 * The built-in list with the added ones in their places. "start" ones keep their order before the rest; an added
 * one next to an unknown or hidden id goes to the end, with a warning.
 */
export function placeAll<T extends Placed>(
  builtIns: readonly T[],
  added: readonly T[],
  defaultPlace: "start" | "end",
): T[] {
  const list = [...builtIns];
  let starts = 0;
  for (const one of added) {
    const place = one.place ?? defaultPlace;
    const at = place === "start" ? starts : indexFor(list, one, place);
    if (at < 0) {
      list.push(one);
      continue;
    }
    list.splice(at, 0, one);
    if (at <= starts) starts += 1;
  }
  return list;
}
