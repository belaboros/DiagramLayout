// Moves stretches that run side by side apart, as far as the shapes around them leave room (FR-5).
import type { Box } from "../box.ts";
import { INEXACT } from "../overlap.ts";
import type { Point } from "../types.ts";
import { insetOf } from "./ends.ts";
import {
  CLEARANCE,
  OWN_CLEARANCE,
  otherAxis,
  rangeOf,
  type Axis,
  type Job,
  type JobEnd,
  type Stretch,
} from "./job.ts";
import { compare, type Part } from "./order.ts";

export interface Way {
  points: Point[];
  /** Undefined for an edge that stays. */
  job: Job | undefined;
}

/** Moving the ones along x makes room for others along y, and the other way round. */
const PASSES: readonly Axis[] = [0, 1, 0, 1];
/** Same position, up to rounding. */
const SAME = 0.01;
/** Stretches further apart than this many gaps don't push each other. */
const REACH = 6;
/** Each time the room is too small, the gaps in question shrink to this part. */
const SHRINK = 0.75;
const SHRINK_STEPS = 16;

/** A stretch that may move between two positions. */
interface Movable extends Stretch {
  min: number;
  max: number;
  part: Part & { points: Point[] };
  /** The place of its edge among all edges. */
  rank: number;
  /** The stretches it has to keep a gap from, on the side of larger positions. */
  next: Pair[];
  /** How far it can move, given the others. */
  lowest: number;
  highest: number;
  /** Its new position if the others only push it up, or down. */
  raised: number;
  lowered: number;
}

interface Pair {
  after: Movable;
  gap: number;
}

/** Changes the points of the ways that don't stay. */
export function spread(ways: readonly Way[], gap: number): void {
  for (const axis of PASSES) {
    const movable = ways.flatMap((way, rank) => movableOf(way, rank, axis));
    moveApart(inOrder(movable, gap));
    for (const { part, at } of movable)
      for (const point of part.points.slice(part.index, part.index + 2))
        point[axis] = at;
  }
}

function movableOf({ job, points }: Way, rank: number, axis: Axis): Movable[] {
  const along = otherAxis(axis);
  return points.slice(1).flatMap((end, index): Movable[] => {
    const start = points[index] ?? end;
    // The other stretches run in the other direction.
    if (start[axis] !== end[axis] || start[along] === end[along]) return [];
    const [from, to] = [
      Math.min(start[along], end[along]),
      Math.max(start[along], end[along]),
    ];
    const stretch = { axis, at: start[axis], from, to };
    const ends = [
      ...(job && index === 0 ? [job.source] : []),
      ...(job && index === points.length - 2 ? [job.target] : []),
    ];
    const [min, max] = job
      ? roomFor(stretch, job, ends)
      : [stretch.at, stretch.at];
    const part = { points, index, axis };
    const limits = { lowest: min, highest: max };
    const moved = { raised: -Infinity, lowered: Infinity };
    return [
      { ...stretch, min, max, part, rank, next: [], ...limits, ...moved },
    ];
  });
}

/** How far a stretch can move. `ends` are the shapes it is attached to. */
function roomFor(
  { axis, at, from, to }: Stretch,
  { source, target, outer, obstacles }: Job,
  ends: readonly JobEnd[],
): [min: number, max: number] {
  let [min, max] = [-Infinity, Infinity];
  const keepBetween = (low: number, high: number) => {
    min = Math.max(min, Math.min(at, low));
    max = Math.min(max, Math.max(at, high));
  };
  for (const { box, placed } of ends) {
    const [low, high] = rangeOf(box, axis);
    const inset = insetOf(high - low);
    if (placed) keepBetween(at, at);
    else keepBetween(low + inset, high - inset);
  }
  if (outer) {
    const [low, high] = rangeOf(outer.box, axis);
    keepBetween(low + CLEARANCE, high - CLEARANCE);
  }
  const own = [source, target].filter(
    (end) => end !== outer && !ends.includes(end),
  );
  const keepFrom = (box: Box, clearance: number) => {
    const [first, last] = rangeOf(box, otherAxis(axis));
    if (last <= from - CLEARANCE || first >= to + CLEARANCE) return;
    const [low, high] = rangeOf(box, axis);
    if (high <= at + 2 * SAME) keepBetween(high + clearance, Infinity);
    else if (low >= at - 2 * SAME) keepBetween(-Infinity, low - clearance);
  };
  for (const { box } of obstacles) keepFrom(box, CLEARANCE);
  for (const { box } of own) keepFrom(box, OWN_CLEARANCE);
  return [min, max];
}

/** The stretches from smaller to larger positions, with the pairs that have to keep a gap. */
function inOrder(movable: readonly Movable[], gap: number): Movable[] {
  const sorted = movable.toSorted((a, b) => a.at - b.at || a.from - b.from);
  const ordered: Movable[] = [];
  for (let i = 0; i < sorted.length;) {
    const at = sorted[i]?.at ?? 0;
    let end = i + 1;
    while ((sorted[end]?.at ?? Infinity) - at < SAME) end += 1;
    ordered.push(...sortLine(sorted.slice(i, end), gap));
    i = end;
  }
  ordered.forEach((after, i) => {
    for (let k = i - 1; k >= 0; k--) {
      const before = ordered[k];
      if (!before || after.at - before.at > REACH * gap) break;
      if (areBeside(before, after, gap)) before.next.push({ after, gap });
    }
  });
  return ordered;
}

/** Whether two stretches of different edges run beside each other somewhere, or nearly. */
const areBeside = (a: Movable, b: Movable, gap: number) =>
  Math.min(a.to, b.to) - Math.max(a.from, b.from) > -gap / 2 &&
  a.rank !== b.rank;

/** Orders the stretches on one line. Where the wishes of three or more contradict, the strongest one counts. */
function sortLine(line: Movable[], gap: number): Movable[] {
  if (line.length < 2) return line;
  const waiting = line.map((stretch) => ({ stretch, before: 0 }));
  const isBefore = (a: Movable, b: Movable) => sideOf(a, b, gap) < 0;
  for (const one of waiting)
    one.before = waiting.filter(
      (other) => other !== one && isBefore(other.stretch, one.stretch),
    ).length;
  const ordered: Movable[] = [];
  while (waiting.length > 0) {
    const least = Math.min(...waiting.map(({ before }) => before));
    const index = waiting.findIndex(({ before }) => before === least);
    const [first] = waiting.splice(index, 1);
    if (!first) break;
    ordered.push(first.stretch);
    for (const one of waiting)
      if (isBefore(first.stretch, one.stretch)) one.before -= 1;
  }
  return ordered;
}

/** Below 0 if `a` has to be before `b`. */
function sideOf(a: Movable, b: Movable, gap: number): number {
  if (!areBeside(a, b, gap)) return 0;
  return a.rank < b.rank ? compare(a.part, b.part) : -compare(b.part, a.part);
}

/**
 * Sets the new positions of stretches in order, each as near as possible to its present one. Moving everything
 * only up, or only down, are two solutions; their mean is one too, and moves neighbours evenly to both sides.
 */
function moveApart(ordered: readonly Movable[]): void {
  shrinkGaps(ordered);
  for (const one of ordered) {
    one.raised = Math.min(one.highest, Math.max(one.at, one.raised));
    for (const { after, gap } of one.next)
      after.raised = Math.max(after.raised, one.raised + gap);
  }
  for (const one of ordered.toReversed()) {
    let lowered = Math.max(one.at, one.lowest);
    for (const { after, gap } of one.next)
      lowered = Math.min(lowered, after.lowered - gap);
    one.lowered = lowered;
  }
  for (const one of ordered) one.at = (one.raised + one.lowered) / 2;
}

/** Shrinks the gaps for which there is no room, until every stretch has a place. */
function shrinkGaps(ordered: readonly Movable[]): void {
  for (let step = 1; step <= SHRINK_STEPS; step++) {
    findLimits(ordered);
    const tight = ordered.flatMap(({ lowest, next }) =>
      next.filter(({ after, gap }) => lowest + gap > after.highest + INEXACT),
    );
    if (tight.length === 0) return;
    for (const pair of tight)
      pair.gap = step < SHRINK_STEPS ? pair.gap * SHRINK : 0;
  }
  findLimits(ordered);
}

/** How far each stretch can move if the ones before and after it need their gaps. */
function findLimits(ordered: readonly Movable[]): void {
  for (const one of ordered) one.lowest = one.min;
  for (const { lowest, next } of ordered)
    for (const { after, gap } of next)
      after.lowest = Math.max(after.lowest, lowest + gap);
  for (const one of ordered.toReversed()) {
    one.highest = one.max;
    for (const { after, gap } of one.next)
      one.highest = Math.min(one.highest, after.highest - gap);
  }
}
