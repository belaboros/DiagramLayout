// The plain graph that Layout Nodes hands to the host's layouter, and what it gets back (ADR-1013).
import type { Point, Side } from "@diagram-layout/edge-layouter";
import type { Box, Size, TextLine } from "../model/diagram.ts";

/** Where the layers run to. */
export type LayoutDirection = "down" | "right" | "up" | "left";

/** What the user chose for Layout Nodes. */
export interface NodeLayoutOptions {
  /** "auto" is right in a wide pane, else down. */
  direction: "auto" | LayoutDirection;
  /** The bends of the right-angled routes. */
  edges: "rounded" | "sharp";
  /** Whether the content of frames and containers stays as it is. */
  frames: "keep" | "relayout";
  grids: "keep" | "relayout";
}

export const DEFAULT_NODE_LAYOUT: NodeLayoutOptions = {
  direction: "auto",
  edges: "rounded",
  frames: "keep",
  grids: "keep",
};

/** A place on the border of a node where edges to something inside it attach. */
export interface GraphPort {
  id: string;
  side: Side;
  /** From the top-left corner of the node. Without it, the layouter chooses the order of the ports on a side. */
  at?: Point;
}

export interface GraphNode {
  /** Unique among nodes and ports. */
  id: string;
  size: Size;
  /** The ports of one node all have a place, or none has. */
  ports?: readonly GraphPort[];
  /** A node with children gets the size they need, but not less than `min`. */
  children?: readonly GraphNode[];
  padding?: Readonly<Record<Side, number>>;
  min?: Size;
}

export interface GraphEdge {
  id: string;
  /** The id of a node or port. */
  source: string;
  target: string;
  /** The text the layouter has to leave room for. */
  label?: readonly TextLine[];
}

export interface NodeGraph {
  nodes: readonly GraphNode[];
  edges: readonly GraphEdge[];
  direction: LayoutDirection;
}

export interface PlacedEdge {
  /** From source to target, both on the box of their node. */
  points: readonly Point[];
  /** The centre of the label. */
  label?: Point;
}

/** All places are absolute, not relative to a parent. */
export interface PlacedGraph {
  nodes: ReadonlyMap<string, Box>;
  ports: ReadonlyMap<string, Point>;
  edges: ReadonlyMap<string, PlacedEdge>;
}

/** Places the nodes and routes the edges with right angles. The same graph always gives the same answer. */
export type NodeLayouter = (graph: NodeGraph) => Promise<PlacedGraph>;
