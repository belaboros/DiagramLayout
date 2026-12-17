import type { Diagram, DiagramEdge } from "../model/diagram.ts";

/** The diagram with one edge changed; the same object if the edge is missing or stays the same. */
export function withEdge(
  diagram: Diagram,
  id: string,
  change: (edge: DiagramEdge) => DiagramEdge,
): Diagram {
  const index = diagram.edges.findIndex((edge) => edge.id === id);
  const edge = diagram.edges[index];
  if (!edge) return diagram;
  const changed = change(edge);
  if (changed === edge) return diagram;
  return { ...diagram, edges: diagram.edges.with(index, changed) };
}
