// A label lies at the middle of its edge's route plus its offset, so it moves with the edge.
// Adapted from OntologyTools, apps/ontology-diagram-editor/src/layout/label.ts at 9c1f0ad (Apache 2.0).
import type { Point } from "@diagram-layout/edge-layouter";
import type { Diagram, DiagramEdge } from "../model/diagram.ts";
import { withEdge } from "./with-edge.ts";

/** The point at half the length of the route. */
function middleOf(points: readonly Point[]): Point {
  const segments = points.slice(1).map((end, i) => {
    const start = points[i] ?? end;
    const length = Math.hypot(end[0] - start[0], end[1] - start[1]);
    return { start, end, length };
  });
  let rest = segments.reduce((sum, { length }) => sum + length, 0) / 2;
  for (const { start, end, length } of segments) {
    if (length > 0 && rest <= length) {
      const part = rest / length;
      return [
        start[0] + (end[0] - start[0]) * part,
        start[1] + (end[1] - start[1]) * part,
      ];
    }
    rest -= length;
  }
  return points[0] ?? [0, 0];
}

/** The centre of the label of an edge, or where one would be. */
export function labelPosition({
  points,
  label,
}: Pick<DiagramEdge, "points" | "label">): Point {
  const [x, y] = middleOf(points);
  return [x + (label?.dx ?? 0), y + (label?.dy ?? 0)];
}

/** Moves the label of an edge (FR-24) by a distance that is rounded to whole units. */
export function moveLabel(
  diagram: Diagram,
  edgeId: string,
  dx: number,
  dy: number,
): Diagram {
  const [right, down] = [Math.round(dx), Math.round(dy)];
  if (right === 0 && down === 0) return diagram;
  return withEdge(diagram, edgeId, (edge) => {
    const { label } = edge;
    if (!label) return edge;
    return {
      ...edge,
      label: { ...label, dx: label.dx + right, dy: label.dy + down },
    };
  });
}
