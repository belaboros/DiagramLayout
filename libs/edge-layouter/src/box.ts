// The box around one or more shapes.
import type { Silhouette } from "./silhouette.ts";

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export function boxAround(shapes: readonly Silhouette[], margin = 0): Box {
  const box = {
    left: Infinity,
    top: Infinity,
    right: -Infinity,
    bottom: -Infinity,
  };
  for (const { centre, halfW, halfH } of shapes) {
    box.left = Math.min(box.left, centre[0] - halfW - margin);
    box.top = Math.min(box.top, centre[1] - halfH - margin);
    box.right = Math.max(box.right, centre[0] + halfW + margin);
    box.bottom = Math.max(box.bottom, centre[1] + halfH + margin);
  }
  return box;
}

export const doMeet = (a: Box, b: Box) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
