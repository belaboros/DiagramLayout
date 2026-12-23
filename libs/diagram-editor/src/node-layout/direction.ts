import type { Size } from "../model/diagram.ts";
import type { LayoutDirection, NodeLayoutOptions } from "./types.ts";

/** A pane this much wider than high gets layers from left to right (spec 0007, FR-4). */
const WIDE = 1.7;

/** The chosen direction; "auto" depends on the pane that shows the diagram. */
export function layoutDirection(
  direction: NodeLayoutOptions["direction"],
  { w, h }: Size,
): LayoutDirection {
  if (direction !== "auto") return direction;
  return w > h * WIDE ? "right" : "down";
}
