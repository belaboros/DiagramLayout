// Diagrams, checks and the real ELK for the tests of Layout Nodes (spec 0007).
import type { Point } from "@diagram-layout/edge-layouter";
import { elkLayouter } from "../src/elk/index.ts";
import type {
  Diagram,
  DiagramEdge,
  DiagramShape,
  NodeLayoutOptions,
} from "../src/index.ts";
import {
  layOutNodes,
  type NodeLayoutRun,
} from "../src/node-layout/lay-out-nodes.ts";
import { ROUTING, type Box } from "./support.ts";

type RunOptions = NodeLayoutRun["options"];

/** Every character is 0.6 of the font size wide, without a canvas. */
const layouter = elkLayouter({
  measure: (text, { size }) => text.length * size * 0.6,
});

export const layOut = (
  diagram: Diagram,
  options: Partial<NodeLayoutOptions> & Partial<RunOptions> = {},
) =>
  layOutNodes(diagram, {
    layouter,
    routing: ROUTING,
    options: {
      edges: "rounded",
      frames: "keep",
      grids: "keep",
      direction: "down",
      ...options,
    },
  });

export const overlaps = ([ax, ay, aw, ah]: Box, [bx, by, bw, bh]: Box) =>
  ax < bx + bw && bx < ax + aw && ay < by + bh && by < ay + ah;

/** The pairs of boxes that overlap. */
export const overlapping = (boxes: readonly Box[]) =>
  boxes.flatMap((box, i) =>
    boxes
      .slice(i + 1)
      .flatMap((other) => (overlaps(box, other) ? [[box, other]] : [])),
  );

export const isRightAngled = ({ points }: DiagramEdge) =>
  points
    .slice(1)
    .every((to, i) => to[0] === points[i]?.[0] || to[1] === points[i]?.[1]);

/** How far a point is from the outline of a shape, roughly in units; 0 on it. */
export function offOutline([px, py]: Point, shape: DiagramShape): number {
  const { x, y, w, h, outline } = shape;
  const [a, b] = [w / 2, h / 2];
  const [dx, dy] = [Math.abs(px - x - a), Math.abs(py - y - b)];
  if (outline.kind === "ellipse")
    return Math.abs(Math.hypot(dx / a, dy / b) - 1) * Math.min(a, b);
  if (outline.kind === "diamond")
    return Math.abs(dx / a + dy / b - 1) * Math.min(a, b);
  const r = Math.min(outline.kind === "rect" ? outline.radius : Infinity, a, b);
  const [cx, cy] = [Math.max(0, dx - (a - r)), Math.max(0, dy - (b - r))];
  if (cx > 0 && cy > 0) return Math.abs(Math.hypot(cx, cy) - r);
  return Math.min(Math.abs(dx - a), Math.abs(dy - b));
}
