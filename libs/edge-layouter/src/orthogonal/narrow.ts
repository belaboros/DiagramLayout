// Two shapes that face each other with only a small part of their sides leave no room there for several edges.
import type { LayoutEdge } from "../types.ts";
import {
  otherAxis,
  rangeOf,
  type Axis,
  type Site,
  type Stretch,
} from "./job.ts";

const keyOf = ({ source, target }: LayoutEdge) =>
  JSON.stringify(source < target ? [source, target] : [target, source]);

/** Finds the narrow part between the two shapes of an edge, if they have too many edges for it. */
export function narrowPartsFor(
  edges: readonly LayoutEdge[],
  gap: number,
): (edge: LayoutEdge, source: Site, target: Site) => Stretch | undefined {
  const counts = new Map<string, number>();
  for (const edge of edges)
    counts.set(keyOf(edge), (counts.get(keyOf(edge)) ?? 0) + 1);
  return (edge, source, target) => {
    const count = counts.get(keyOf(edge)) ?? 1;
    if (count < 2 || edge.source === edge.target) return undefined;
    const part = ([0, 1] as const)
      .map((axis) => sharedPart(axis, source, target))
      .find((found) => found !== undefined);
    if (!part || part.to - part.from >= count * gap) return undefined;
    // Beside a side that is hardly longer, bends would give no more room.
    const isLonger = ({ box }: Site) => {
      const [from, to] = rangeOf(box, otherAxis(part.axis));
      return to - from >= part.to - part.from + gap;
    };
    return isLonger(source) && isLonger(target) ? part : undefined;
  };
}

/** The part that both shapes have beside the gap between them, as a stretch in the middle of that gap. */
function sharedPart(axis: Axis, a: Site, b: Site): Stretch | undefined {
  const [across, along] = [axis, otherAxis(axis)].map((one) => {
    const [first, second] = [rangeOf(a.box, one), rangeOf(b.box, one)];
    return {
      from: Math.max(first[0], second[0]),
      to: Math.min(first[1], second[1]),
    };
  });
  if (!across || !along) return undefined;
  const isApart = across.from > across.to;
  if (!isApart || along.from >= along.to) return undefined;
  return { axis, at: (across.from + across.to) / 2, ...along };
}
