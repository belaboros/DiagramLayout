// Which shape is in which, and which edges are inside a frame (spec 0001 "Terms").
import type { Diagram, DiagramEdge, DiagramShape } from "./diagram.ts";

export interface ShapeTree {
  shapes: ReadonlyMap<string, DiagramShape>;
  /** The shapes directly in this one. */
  membersOf: (id: string) => readonly DiagramShape[];
  /** The shapes around this one, the nearest first. */
  ancestorsOf: (id: string) => string[];
  /** Everything in this shape, at any depth. */
  descendantsOf: (id: string) => string[];
}

/** The ids reached from `start` step by step, each once and without `start`. */
function reach(start: string, next: (id: string) => string[]): string[] {
  const found = new Set([start]);
  // A set also visits what is added while it is being walked.
  for (const id of found) for (const other of next(id)) found.add(other);
  found.delete(start);
  return [...found];
}

export function treeOf(all: readonly DiagramShape[]): ShapeTree {
  const shapes = new Map(all.map((shape) => [shape.id, shape]));
  const members = new Map<string, DiagramShape[]>();
  for (const shape of all) {
    if (shape.parent === undefined) continue;
    const others = members.get(shape.parent);
    if (others) others.push(shape);
    else members.set(shape.parent, [shape]);
  }
  const membersOf = (id: string) => members.get(id) ?? [];
  const parentOf = (id: string) => {
    const parent = shapes.get(id)?.parent;
    return parent !== undefined && shapes.has(parent) ? [parent] : [];
  };
  return {
    shapes,
    membersOf,
    ancestorsOf: (id) => reach(id, parentOf),
    descendantsOf: (id) => reach(id, (one) => membersOf(one).map((m) => m.id)),
  };
}

/** True if source and target are in the same frame or grid, directly or through others. Containers don't count. */
export function isInsideFrame(
  { source, target }: DiagramEdge,
  tree: ShapeTree,
): boolean {
  const around = new Set(tree.ancestorsOf(target));
  return tree.ancestorsOf(source).some((id) => {
    const role = tree.shapes.get(id)?.role;
    return around.has(id) && (role === "frame" || role === "grid");
  });
}

/** The ids of the edges inside a frame or grid. */
export function edgesInsideFrames({ shapes, edges }: Diagram): Set<string> {
  const tree = treeOf(shapes);
  const inside = edges.filter((edge) => isInsideFrame(edge, tree));
  return new Set(inside.map(({ id }) => id));
}
