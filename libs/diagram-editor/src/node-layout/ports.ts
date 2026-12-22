// Edges to something inside a block attach to a port on its border (plan 0007 "Blocks and ports").
import type { Point, Side } from "@diagram-layout/edge-layouter";
import type { Box, DiagramShape } from "../model/diagram.ts";
import { centreOf } from "../model/measures.ts";
import type { ShapeTree } from "../model/tree.ts";
import type { LayoutDirection } from "./types.ts";

const FORWARD: Readonly<Record<LayoutDirection, Side>> = {
  down: "bottom",
  right: "right",
  up: "top",
  left: "left",
};

const BACKWARD: Readonly<Record<LayoutDirection, Side>> = {
  down: "top",
  right: "left",
  up: "bottom",
  left: "right",
};

/** Away from the names of the bars, which are at the top and at the left; a heading is there itself. */
function gridSide(member: string, block: DiagramShape): Side | undefined {
  if (block.role !== "grid") return undefined;
  const { columns, headings } = block.grid;
  if (headings?.columns.id === member) return "top";
  if (headings?.rows.id === member) return "left";
  return columns.includes(member) ? "bottom" : "right";
}

/** The box between a side of a member and the same side of its block. */
function wayOut(member: Box, block: Box, side: Side): Box {
  const [x, y] = sideMiddle(member, side);
  const [borderX, borderY] = sideMiddle(block, side);
  if (side === "top" || side === "bottom")
    return { x, y: Math.min(y, borderY), w: 0, h: Math.abs(borderY - y) };
  return { x: Math.min(x, borderX), y, w: Math.abs(borderX - x), h: 0 };
}

const touches = (a: Box, b: Box) =>
  a.x <= b.x + b.w && b.x <= a.x + a.w && a.y <= b.y + b.h && b.y <= a.y + a.h;

const lengthOf = ({ w, h }: Box) => w + h;

/**
 * The side of a block where an edge to a member attaches: the one the direction asks for, or if other shapes are in
 * the way there, the nearest one with a free way. Without any free way it is the first again.
 */
export function portSide(
  member: DiagramShape,
  block: DiagramShape,
  end: "source" | "target",
  { direction, tree }: { direction: LayoutDirection; tree: ShapeTree },
): Side {
  const ofGrid = gridSide(member.id, block);
  if (ofGrid) return ofGrid;
  const wanted = (end === "source" ? FORWARD : BACKWARD)[direction];
  const around = new Set([
    member.id,
    ...tree.ancestorsOf(member.id),
    ...tree.descendantsOf(member.id),
  ]);
  const others = tree
    .descendantsOf(block.id)
    .flatMap((id) => (around.has(id) ? [] : (tree.shapes.get(id) ?? [])));
  const ways = (["top", "right", "bottom", "left"] as const)
    .map((side) => ({ side, way: wayOut(member, block, side) }))
    .filter(({ way }) => !others.some((other) => touches(way, other)))
    .toSorted((a, b) => lengthOf(a.way) - lengthOf(b.way));
  const isFree = ways.some(({ side }) => side === wanted);
  return isFree ? wanted : (ways[0]?.side ?? wanted);
}

/** Unique among nodes and ports: no shape has a line break in its id. */
export const portId = (member: string, side: Side) => `${member}\n${side}`;

/** The middle of a side of a box. */
export function sideMiddle(box: Box, side: Side): Point {
  const [cx, cy] = centreOf(box);
  switch (side) {
    case "top":
      return [cx, box.y];
    case "bottom":
      return [cx, box.y + box.h];
    case "left":
      return [box.x, cy];
    case "right":
      return [box.x + box.w, cy];
  }
}

/** The place of a member's port, from the top-left corner of its block: straight beside the member. */
export function portPlace(member: Box, block: Box, side: Side): Point {
  const [x, y] = sideMiddle(member, side);
  const [borderX, borderY] = sideMiddle(block, side);
  const isAcross = side === "top" || side === "bottom";
  return isAcross
    ? [x - block.x, borderY - block.y]
    : [borderX - block.x, y - block.y];
}
