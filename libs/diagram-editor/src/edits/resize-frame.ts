// Adapted from OntologyTools, apps/ontology-diagram-editor/src/layout/frames.ts at 9c1f0ad (Apache 2.0).
import type { Box, Diagram, DiagramShape, Size } from "../model/diagram.ts";
import { treeOf, type ShapeTree } from "../model/tree.ts";
import { boxAround, sameBox, union, withGrownFrames } from "./boxes.ts";
import { arrangeGrid } from "./grids.ts";
import { withShapes } from "./routes.ts";
import type { Routing } from "./routing.ts";

export type FrameHandle = "n" | "ne" | "e" | "se" | "s" | "sw" | "w" | "nw";

export interface FrameResize {
  id: string;
  /** The dragged side or corner. */
  handle: FrameHandle;
  /** Rounded to whole units. */
  dx: number;
  dy: number;
}

interface Sides {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

const sidesOf = ({ x, y, w, h }: Box): Sides => ({
  left: x,
  top: y,
  right: x + w,
  bottom: y + h,
});

/** How small a frame or grid may get: around its members, if it has to contain any, and at least `size`. */
interface Limit {
  members?: Box;
  size: Size;
}

function limitOf(shape: DiagramShape, tree: ShapeTree): Limit | undefined {
  if (shape.role === "grid") return { size: shape.grid.min };
  if (shape.role !== "frame") return undefined;
  const { frame } = shape;
  const content = union(tree.membersOf(shape.id));
  if (!content) return { size: frame.empty };
  return {
    members: boxAround(content, frame),
    size: { w: frame.minWidth, h: 0 },
  };
}

function dragged(box: Box, { handle, dx, dy }: FrameResize): Sides {
  const sides = sidesOf(box);
  if (handle.includes("w")) sides.left += Math.round(dx);
  if (handle.includes("e")) sides.right += Math.round(dx);
  if (handle.includes("n")) sides.top += Math.round(dy);
  if (handle.includes("s")) sides.bottom += Math.round(dy);
  return sides;
}

/** The sides outside of the members' box, and not closer together than the smallest size. */
function limited(sides: Sides, handle: FrameHandle, limit: Limit): Box {
  const { members, size } = limit;
  const inner = members ? sidesOf(members) : sides;
  let left = Math.min(sides.left, inner.left);
  let top = Math.min(sides.top, inner.top);
  const right = Math.max(sides.right, inner.right);
  const bottom = Math.max(sides.bottom, inner.bottom);
  const w = Math.max(right - left, size.w);
  const h = Math.max(bottom - top, size.h);
  if (handle.includes("w")) left = right - w;
  if (handle.includes("n")) top = bottom - h;
  return { x: left, y: top, w, h };
}

/**
 * Resizes a frame or grid by dragging one of its handles (FR-22), but not below what it contains. The bars of
 * a grid are spread over its new box, frames around it grow, and the edges of all of these are fitted.
 */
export function resizeFrame(
  diagram: Diagram,
  resize: FrameResize,
  routing: Routing,
): Diagram {
  const tree = treeOf(diagram.shapes);
  const shape = tree.shapes.get(resize.id);
  const limit = shape && limitOf(shape, tree);
  if (!limit) return diagram;
  const box = limited(dragged(shape, resize), resize.handle, limit);
  if (sameBox(box, shape)) return diagram;
  const resized = { ...shape, ...box };
  const changed = new Map([[shape.id, resized], ...partsOf(resized, tree)]);
  return withShapes(diagram, withGrownFrames(tree, changed), routing);
}

/** The bars and headings of a grid at their new places, without those that stay. */
function partsOf(
  shape: DiagramShape,
  tree: ShapeTree,
): [string, DiagramShape][] {
  if (shape.role !== "grid") return [];
  return [...arrangeGrid(shape, shape.grid).boxes].flatMap(([id, box]) => {
    const part = tree.shapes.get(id);
    return part && !sameBox(part, box) ? [[id, { ...part, ...box }]] : [];
  });
}
