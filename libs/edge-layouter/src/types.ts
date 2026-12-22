/** x and y; y grows downwards. */
export type Point = [x: number, y: number];

/** The drawn border of a shape. The radius of a rectangle is limited to half its width and height. */
export type Outline =
  { kind: "rect"; radius: number } | { kind: "pill" | "ellipse" | "diamond" };

/** A shape an edge can attach to: the box from its top-left corner, and the outline drawn in it. */
export interface LayoutShape {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  outline: Outline;
}

export type Side = "top" | "right" | "bottom" | "left";

/** The place of an edge's end: 0 to 1 along a side of the box, from the left or the top. */
export interface PlacedEnd {
  side: Side;
  at: number;
}

export interface LayoutEdge {
  id: string;
  source: string;
  target: string;
  /** The present route. An algorithm replaces it; an edge to keep needs it. */
  points?: readonly Point[];
  /** Ends the user put somewhere. `rerouteEdges` and `attachEnds` keep them; `layoutEdges` ignores them. */
  placed?: { source?: PlacedEnd; target?: PlacedEnd };
}

export interface LayoutInput {
  shapes: readonly LayoutShape[];
  edges: readonly LayoutEdge[];
}

export interface LayoutOptions {
  /** The id of an algorithm, see `listAlgorithms`. */
  algorithm: string;
  /** Distance between parallel edges; 12 by default. It shrinks where the shapes are too small. */
  parallelGap?: number;
  /** Ids of edges that stay as they are. They take no part in the spreading of parallel edges. */
  keep?: readonly string[];
}

/** The points of each edge, by edge id, from source to target. */
export type Routes = Record<string, Point[]>;

/** An edge whose route is known. */
export interface RoutedEdge extends LayoutEdge {
  points: readonly Point[];
}

/** What an algorithm gets: checked input, the edges it has to route, and the known routes around them (ADR-1006). */
export interface RouteContext {
  shapes: ReadonlyMap<string, LayoutShape>;
  /** An algorithm must return a route for each of them. */
  edges: readonly LayoutEdge[];
  /** Edges that this call doesn't change, as far as their route is known. */
  fixed: readonly RoutedEdge[];
  /**
   * Edges to route that have a placed end, with their default route. An algorithm may return another route that
   * leaves placed ends where they are; otherwise the default stays.
   */
  connected: readonly RoutedEdge[];
  parallelGap: number;
}

export interface Algorithm {
  id: string;
  /** Shown to users. */
  name: string;
  /**
   * Whether every stretch of its routes is horizontal or vertical (ADR-1014). An editor can then round the bends, and
   * route an edge again after one of its ends has moved.
   */
  rightAngled?: boolean;
  /** Returns a route for every edge of the context, and changes nothing. */
  route: (context: RouteContext) => Routes;
}

/** What an application needs to offer an algorithm. */
export type AlgorithmInfo = Pick<Algorithm, "id" | "name" | "rightAngled">;
