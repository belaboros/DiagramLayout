// Which of two places of a group is better: several measures in order of importance, smaller first.
import type { Line } from "./obstacles.ts";
import type { Placement } from "./places.ts";

/** Values closer together than this count as equal, and then the earlier place stays. */
const SAME = 1e-6;

/** May stop when the value is above `limit`. */
export type Measure = (placement: Placement, limit: number) => number;

/**
 * The values of a placement if they are better than `best`, the values of the best place so far. A measure is only
 * taken if the earlier ones are not worse.
 */
export function betterValues(
  placement: Placement,
  measures: readonly Measure[],
  best: readonly number[],
): number[] | undefined {
  const values: number[] = [];
  let isBetter = false;
  for (const [i, measure] of measures.entries()) {
    const toBeat: number = isBetter ? Infinity : (best[i] ?? Infinity);
    const value: number = measure(placement, toBeat);
    if (value > toBeat + SAME) return undefined;
    isBetter ||= value < toBeat - SAME;
    values.push(value);
  }
  return isBetter ? values : undefined;
}

/** All values of a placement. */
export const valuesOf = (
  placement: Placement,
  measures: readonly Measure[],
): number[] => measures.map((measure) => measure(placement, Infinity));

/** How far both ends of all lines are from their starting places, together. */
export const distanceFrom =
  (starting: readonly Line[]): Measure =>
  ({ lines }) =>
    lines.reduce((sum, [from, to], i) => {
      const [start, end] = starting[i] ?? [from, to];
      return (
        sum +
        Math.hypot(from[0] - start[0], from[1] - start[1]) +
        Math.hypot(to[0] - end[0], to[1] - end[1])
      );
    }, 0);
