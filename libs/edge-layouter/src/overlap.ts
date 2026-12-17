// Whether two outlines are apart, and whether one box lies inside another.
import { reachOf } from "./crossing.ts";
import type { Silhouette } from "./silhouette.ts";
import type { Point } from "./types.ts";

/** Outlines nearer than this touch: the gap would vanish when the points are rounded. */
const TOUCHING = 0.01;
/** Sums of coordinates are inexact by far less than this; without it, a route could change when both shapes move. */
export const INEXACT = 1e-6;

/**
 * Whether there is a gap between two outlines: a direction in which the distance of the centres is larger
 * than what both outlines reach. Outlines are symmetric, so only directions towards the other centre matter:
 * from (1, 0) over (1 - s, s) to (0, 1). On the way the gap rises to one maximum and falls again, so a ternary search finds it.
 */
export function areApart(a: Silhouette, b: Silhouette): boolean {
  const dx = Math.abs(b.centre[0] - a.centre[0]);
  const dy = Math.abs(b.centre[1] - a.centre[1]);
  const gapAt = (s: number) => {
    const normal: Point = [1 - s, s];
    const reach = reachOf(a, normal) + reachOf(b, normal);
    return normal[0] * dx + normal[1] * dy - reach;
  };
  let [lo, hi] = [0, 1];
  if (gapAt(lo) > TOUCHING || gapAt(hi) > TOUCHING) return true;
  for (let i = 0; i < 40; i++) {
    const third = (hi - lo) / 3;
    if (gapAt(lo + third) < gapAt(hi - third)) lo += third;
    else hi -= third;
  }
  return gapAt((lo + hi) / 2) > TOUCHING;
}

/** Whether the box of `inner` lies inside the box of `outer`; borders may touch. */
export function isInside(inner: Silhouette, outer: Silhouette): boolean {
  const dx = Math.abs(inner.centre[0] - outer.centre[0]);
  const dy = Math.abs(inner.centre[1] - outer.centre[1]);
  return (
    dx + inner.halfW <= outer.halfW + INEXACT &&
    dy + inner.halfH <= outer.halfH + INEXACT
  );
}
