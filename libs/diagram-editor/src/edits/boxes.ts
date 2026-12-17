// Boxes of frames: the smallest one around the members, and growing the frames around changed shapes.
// Adapted from OntologyTools, apps/ontology-diagram-editor/src/layout/frames.ts at 9c1f0ad (Apache 2.0).
import type { Box, DiagramShape, FrameSizes } from "../model/diagram.ts";
import type { ShapeTree } from "../model/tree.ts";

export const sameBox = (a: Box, b: Box) =>
  a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h;

/** The box around all of these; undefined for none. */
export function union(boxes: readonly Box[]): Box | undefined {
  if (boxes.length === 0) return undefined;
  const x = Math.min(...boxes.map((box) => box.x));
  const y = Math.min(...boxes.map((box) => box.y));
  const right = Math.max(...boxes.map((box) => box.x + box.w));
  const bottom = Math.max(...boxes.map((box) => box.y + box.h));
  return { x, y, w: right - x, h: bottom - y };
}

/** The box a frame needs around its members: with padding, and the label band on its side. */
export function boxAround(members: Box, sizes: FrameSizes): Box {
  const { padding, labelBand, labelSide } = sizes;
  return {
    x: members.x - padding,
    y: members.y - padding - (labelSide === "top" ? labelBand : 0),
    w: members.w + 2 * padding,
    h: members.h + 2 * padding + labelBand,
  };
}

/**
 * The changed shapes with the frames around them, which grow where a member would stick out. Frames never
 * shrink, containers keep their size, and a frame that is among the changed shapes stays as it is there.
 */
export function withGrownFrames(
  tree: ShapeTree,
  changed: ReadonlyMap<string, DiagramShape>,
): Map<string, DiagramShape> {
  const result = new Map(changed);
  const around = new Set([...changed.keys()].flatMap(tree.ancestorsOf));
  const depth = (id: string) => tree.ancestorsOf(id).length;
  const deepestFirst = [...around].toSorted((a, b) => depth(b) - depth(a));
  for (const id of deepestFirst) {
    const frame = tree.shapes.get(id);
    if (frame?.role !== "frame" || changed.has(id)) continue;
    const members = tree.membersOf(id).map((one) => result.get(one.id) ?? one);
    const content = union(members);
    const box = content && union([frame, boxAround(content, frame.frame)]);
    if (box && !sameBox(box, frame)) result.set(id, { ...frame, ...box });
  }
  return result;
}
