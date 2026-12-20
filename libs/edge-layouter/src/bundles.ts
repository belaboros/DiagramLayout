// Groups the edges between the same two shapes. All groups and their edges are in the order of the edge ids.
import type { LayoutEdge } from "./types.ts";

/** The edges between the same two shapes, in either direction. */
export interface Bundle {
  /** The shape ids in a fixed order, so the sideways direction doesn't depend on an edge's direction. */
  ends: [first: string, second: string];
  edges: LayoutEdge[];
}

const inOrder = (a: string, b: string) => (a < b ? -1 : 1);

export function bundlesOf(edges: readonly LayoutEdge[]): Bundle[] {
  const bundles = new Map<string, Bundle>();
  for (const edge of edges.toSorted((a, b) => inOrder(a.id, b.id))) {
    const { source, target } = edge;
    const ends: Bundle["ends"] =
      inOrder(source, target) < 0 ? [source, target] : [target, source];
    const key = JSON.stringify(ends);
    const bundle = bundles.get(key);
    if (bundle) bundle.edges.push(edge);
    else bundles.set(key, { ends, edges: [edge] });
  }
  return [...bundles.values()];
}
