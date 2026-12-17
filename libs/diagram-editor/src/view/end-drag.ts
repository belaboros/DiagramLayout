// Adapted from OntologyTools, apps/ontology-diagram-editor/src/ui/diagram/end-drag.ts at 9c1f0ad (Apache 2.0).
import {
  nearestEnd,
  type PlacedEnd,
  type Point,
} from "@diagram-layout/edge-layouter";
import type { DiagramShape } from "../model/diagram.ts";

/** Screen pixels along a side within which an end snaps. */
const END_SNAP = 6;
const SNAP_PLACES = [0.25, 0.5, 0.75] as const;

export interface EndDrag {
  pointer: Point;
  shape: DiagramShape;
  scale: number;
  snaps: boolean;
}

/** The place on the outline nearest to the pointer, or the middle or quarter point beside it (FR-23). */
export function draggedEnd({
  pointer,
  shape,
  scale,
  snaps,
}: EndDrag): PlacedEnd {
  const end = nearestEnd(pointer, shape);
  if (!snaps) return end;
  const isHorizontal = end.side === "top" || end.side === "bottom";
  const length = (isHorizontal ? shape.w : shape.h) * scale;
  const distance = (at: number) => Math.abs(end.at - at) * length;
  const near = SNAP_PLACES.filter((at) => distance(at) <= END_SNAP);
  const [at] = near.toSorted((a, b) => distance(a) - distance(b));
  return at === undefined ? end : { side: end.side, at };
}
