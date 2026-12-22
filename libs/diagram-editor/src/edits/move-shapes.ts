// Adapted from OntologyTools, apps/ontology-diagram-editor/src/layout/move-nodes.ts at 9c1f0ad (Apache 2.0).
import type { Diagram, DiagramShape } from "../model/diagram.ts";
import { treeOf, type ShapeTree } from "../model/tree.ts";
import { withGrownFrames } from "./boxes.ts";
import { withShapes } from "./routes.ts";
import type { Routing } from "./routing.ts";

export interface ShapeMove {
  ids: readonly string[];
  /** Rounded to whole units. */
  dx: number;
  dy: number;
}

/** The shapes that move when these are dragged: with everything in them, and the whole grid for a bar or heading. */
export function movedWith(
  tree: ShapeTree,
  ids: readonly string[],
): Set<string> {
  const moved = new Set<string>();
  for (const id of ids) {
    const shape = tree.shapes.get(id);
    if (!shape) continue;
    const isPart = shape.role === "bar" || shape.role === "heading";
    const start = isPart ? (shape.parent ?? id) : id;
    for (const one of [start, ...tree.descendantsOf(start)]) moved.add(one);
  }
  return moved;
}

/**
 * Moves shapes and everything in them (FR-20 to FR-22). Frames around them grow. During a drag, call it with
 * the diagram from the start of the drag, not with the last step: bend points are gone after one step.
 */
export function moveShapes(
  diagram: Diagram,
  move: ShapeMove,
  routing: Routing,
): Diagram {
  const [dx, dy] = [Math.round(move.dx), Math.round(move.dy)];
  const tree = treeOf(diagram.shapes);
  const moved = movedWith(tree, move.ids);
  if (moved.size === 0 || (dx === 0 && dy === 0)) return diagram;
  const shifted = new Map<string, DiagramShape>();
  for (const shape of diagram.shapes)
    if (moved.has(shape.id))
      shifted.set(shape.id, { ...shape, x: shape.x + dx, y: shape.y + dy });
  const changed = withGrownFrames(tree, shifted);
  return withShapes(diagram, changed, routing, { moved, dx, dy });
}
