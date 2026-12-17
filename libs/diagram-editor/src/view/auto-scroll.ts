// Adapted from OntologyTools, apps/ontology-diagram-editor/src/ui/diagram/gesture-start.ts at 9c1f0ad (Apache 2.0).
import type { Point } from "@diagram-layout/edge-layouter";

/** The place of the editor in the window. */
export type PaneRect = Pick<DOMRect, "left" | "top" | "width" | "height">;

const BORDER = 20;
const STEP = 10;

function stepAt(position: number, start: number, size: number): number {
  if (position < start + BORDER) return STEP;
  return position > start + size - BORDER ? -STEP : 0;
}

/** How far to pan at each tick while shapes are dragged near or over the border of the pane. */
export function autoScrollStep(pane: PaneRect, [x, y]: Point): Point {
  if (pane.width <= 0 || pane.height <= 0) return [0, 0];
  return [stepAt(x, pane.left, pane.width), stepAt(y, pane.top, pane.height)];
}
