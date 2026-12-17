// Zoom, pan and fit (FR-26) as pure functions: screen = world * scale + (tx, ty).
// Adapted from OntologyTools, apps/ontology-diagram-editor/src/ui/diagram/viewport.ts at 9c1f0ad (Apache 2.0).
import type { Point } from "@diagram-layout/edge-layouter";
import type { Box, Diagram, Size } from "../model/diagram.ts";

/** The part of the diagram that is shown: the place of its origin in the pane, and the zoom. */
export interface Viewport {
  tx: number;
  ty: number;
  scale: number;
}

const MIN_SCALE = 0.05;
const MAX_SCALE = 160;
const FIT_MARGIN = 24;

export const toScreen = ({ tx, ty, scale }: Viewport, [x, y]: Point): Point => [
  x * scale + tx,
  y * scale + ty,
];

export const toWorld = ({ tx, ty, scale }: Viewport, [x, y]: Point): Point => [
  (x - tx) / scale,
  (y - ty) / scale,
];

/** Zooms by a factor; the point under the cursor stays where it is. */
export function zoomAt(
  viewport: Viewport,
  factor: number,
  cursor: Point,
): Viewport {
  const wanted = viewport.scale * factor;
  const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, wanted));
  const [x, y] = toWorld(viewport, cursor);
  return { scale, tx: cursor[0] - x * scale, ty: cursor[1] - y * scale };
}

export const pan = (viewport: Viewport, dx: number, dy: number): Viewport => ({
  ...viewport,
  tx: viewport.tx + dx,
  ty: viewport.ty + dy,
});

/** The box around all shapes and routes; without any, an empty one at the origin. */
export function contentBounds({ shapes, edges }: Diagram): Box {
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
  const add = (x: number, y: number) => {
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x);
    bottom = Math.max(bottom, y);
  };
  for (const { x, y, w, h } of shapes) {
    add(x, y);
    add(x + w, y + h);
  }
  for (const { points } of edges) for (const [x, y] of points) add(x, y);
  if (left > right) return { x: 0, y: 0, w: 0, h: 0 };
  return { x: left, y: top, w: right - left, h: bottom - top };
}

/** "Fit": the whole diagram in the middle of the pane, at most at its real size. */
export function fitView(diagram: Diagram, pane: Size): Viewport {
  const { x, y, w, h } = contentBounds(diagram);
  const zoomFor = (available: number, needed: number) =>
    Math.max(1, available - 2 * FIT_MARGIN) / Math.max(1, needed);
  const wanted = Math.min(1, zoomFor(pane.w, w), zoomFor(pane.h, h));
  const scale = Math.max(MIN_SCALE, wanted);
  return {
    scale,
    tx: pane.w / 2 - (x + w / 2) * scale,
    ty: pane.h / 2 - (y + h / 2) * scale,
  };
}
