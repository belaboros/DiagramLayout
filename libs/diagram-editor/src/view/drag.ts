// What a drag does to the diagram. Pure: the same drag gives the preview while the pointer moves and the edit
// when it is released, always from the diagram at the start of the drag.
// Adapted from OntologyTools, apps/ontology-diagram-editor/src/ui/diagram/gestures.ts at 9c1f0ad (Apache 2.0).
import type { PlacedEnd, Point } from "@diagram-layout/edge-layouter";
import { moveLabel } from "../edits/labels.ts";
import { moveEnd } from "../edits/move-end.ts";
import { movedWith, moveShapes } from "../edits/move-shapes.ts";
import { resizeFrame } from "../edits/resize-frame.ts";
import type { Routing } from "../edits/routing.ts";
import type { Box, Diagram } from "../model/diagram.ts";
import { treeOf } from "../model/tree.ts";
import type { PaneRect } from "./auto-scroll.ts";
import { draggedEnd } from "./end-drag.ts";
import type { Gesture } from "./press.ts";
import type { Mods } from "./selection.ts";
import { snapMove, type Guide } from "./snap.ts";
import { toWorld, type Viewport } from "./viewport.ts";

export interface Drag {
  gesture: Gesture;
  /** Of the pointer, in the window. */
  start: Point;
  last: Point;
  pane: PaneRect;
  /** At the press, and now: it changes while the pane scrolls by itself. */
  startViewport: Viewport;
  viewport: Viewport;
  moved: boolean;
  /** The last place of a dragged end at which its edge had a length. */
  placed?: PlacedEnd;
}

export interface Change {
  edit: (diagram: Diagram) => Diagram;
  guides: Guide[];
}

const DRAG_TOLERANCE = 4;

/** A press whose pointer moves no further than this is a click. */
export const isBeyondTolerance = ({ start, last }: Drag) =>
  Math.abs(last[0] - start[0]) > DRAG_TOLERANCE ||
  Math.abs(last[1] - start[1]) > DRAG_TOLERANCE;

const inPane = ({ pane }: Drag, [x, y]: Point): Point => [
  x - pane.left,
  y - pane.top,
];

/** The pointer in the diagram. */
const pointerOf = (drag: Drag) =>
  toWorld(drag.viewport, inPane(drag, drag.last));

/** How far the pointer has moved in the diagram. */
function distanceOf(drag: Drag): Point {
  const [x, y] = pointerOf(drag);
  const start = toWorld(drag.startViewport, inPane(drag, drag.start));
  return [x - start[0], y - start[1]];
}

/** The rectangle between the press and the pointer, in the pane. */
export function rubberbandOf(drag: Drag): Box {
  const [a, b] = [inPane(drag, drag.start), inPane(drag, drag.last)];
  return {
    x: Math.min(a[0], b[0]),
    y: Math.min(a[1], b[1]),
    w: Math.abs(a[0] - b[0]),
    h: Math.abs(a[1] - b[1]),
  };
}

/** The ids of the shapes that are completely in the rubberband. */
export function shapesInside(drag: Drag, diagram: Diagram): string[] {
  const { x, y, w, h } = rubberbandOf(drag);
  const [left, top] = toWorld(drag.viewport, [x, y]);
  const [right, bottom] = toWorld(drag.viewport, [x + w, y + h]);
  return diagram.shapes
    .filter(
      (shape) =>
        shape.x >= left &&
        shape.y >= top &&
        shape.x + shape.w <= right &&
        shape.y + shape.h <= bottom,
    )
    .map(({ id }) => id);
}

type GestureOf<Kind> = Extract<Gesture, { kind: Kind }>;

function moveChange(
  drag: Drag,
  { ids }: GestureOf<"move">,
  { diagram, routing, mods }: DragContext,
): Change {
  const [dx, dy] = distanceOf(drag);
  const moved = movedWith(treeOf(diagram.shapes), ids);
  const moving = diagram.shapes.filter(({ id }) => moved.has(id));
  const others = diagram.shapes.filter(({ id }) => !moved.has(id));
  const { scale } = drag.viewport;
  const lockAxis = mods.shift;
  const snapped = mods.alt
    ? { dx, dy, guides: [] }
    : snapMove({ moving, others, dx, dy, lockAxis, scale });
  const move = { ids, dx: snapped.dx, dy: snapped.dy };
  return {
    edit: (before) => moveShapes(before, move, routing),
    guides: snapped.guides,
  };
}

/** Undefined until the end has been at a place where its edge has a length. */
function endChange(
  drag: Drag,
  { id, end }: GestureOf<"end">,
  { diagram, routing, mods }: DragContext,
): Change | undefined {
  const edge = diagram.edges.find((one) => one.id === id);
  const shape = diagram.shapes.find((one) => one.id === edge?.[end]);
  if (!edge || !shape) return undefined;
  const { scale } = drag.viewport;
  const pointer = pointerOf(drag);
  const to = draggedEnd({ pointer, shape, scale, snaps: !mods.alt });
  const before = edge.placed?.[end];
  const isBack = before?.side === to.side && before.at === to.at;
  if (isBack || moveEnd(diagram, id, end, to, routing) !== diagram)
    drag.placed = to;
  const { placed } = drag;
  return (
    placed && {
      edit: (present) => moveEnd(present, id, end, placed, routing),
      guides: [],
    }
  );
}

export interface DragContext {
  diagram: Diagram;
  routing: Routing;
  mods: Mods;
}

/** The change a drag stands for; undefined if it doesn't edit the diagram. */
export function changeOf(drag: Drag, context: DragContext): Change | undefined {
  const { gesture } = drag;
  const [dx, dy] = distanceOf(drag);
  switch (gesture.kind) {
    case "move":
      return moveChange(drag, gesture, context);
    case "end":
      return endChange(drag, gesture, context);
    case "label":
      return {
        edit: (before) => moveLabel(before, gesture.id, dx, dy),
        guides: [],
      };
    case "resize": {
      const { id, handle } = gesture;
      const resize = { id, handle, dx, dy };
      return {
        edit: (before) => resizeFrame(before, resize, context.routing),
        guides: [],
      };
    }
    default:
      return undefined;
  }
}
