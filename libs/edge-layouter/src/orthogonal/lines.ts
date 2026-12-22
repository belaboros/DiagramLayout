// The lines on which a route may run: beside, between and through the middle of shapes. Each step from one
// crossing of two lines to the next has a cost for the shapes and edges it meets.
import { doMeet, type Box } from "../box.ts";
import {
  CLEARANCE,
  OWN_CLEARANCE,
  otherAxis,
  rangeOf,
  type Axis,
  type Job,
  type Line,
  type Obstacle,
  type Stretch,
} from "./job.ts";

/** Distance of a line from the shape beside it. */
export const BESIDE = 10;
/** Running closer to a shape than the clearance is worse than some more bends and crossings. */
const CLOSE_COST = 500;
/** Crossing an edge. */
const EDGE_COST = 120;
/** Going straight where edges have no room side by side, which is worse than a way around one of the shapes. */
const NARROW_COST = 1000;
/** Running through a shape. A limit of this much forbids it. */
export const SHAPE_COST = 10_000;
/** Running through one of the edge's own shapes is always forbidden. */
export const OWN_COST = 1e9;
/** A line that is no deeper in a shape only touches it. */
const TOUCH = 0.02;

/** The crossings are numbered row by row. */
export interface Grid {
  xs: Float64Array;
  ys: Float64Array;
  /** The cost of the step from each crossing to the right, and down; infinite if there is no such step. */
  right: Float64Array;
  down: Float64Array;
}

/** Lines are rounded like the points of routes, so that equal ones are found. */
export const round = (value: number) => Math.round(value * 100) / 100;

export interface Extent {
  view: Box;
  /** Steps for which shapes and edges cost this much or more are forbidden. */
  limit: number;
  /** About how many lines each direction may have. */
  most: number;
  /** How many it gets if it has more than that; left out, `most`. */
  else?: number;
}

export function gridFor(
  job: Job,
  known: readonly Stretch[],
  { view, limit, ...count }: Extent,
): Grid {
  const near = job.obstacles.filter(({ box }) => doMeet(box, view));
  const lines = (axis: Axis) => linesAlong(job, near, { axis, view, ...count });
  const [xs, ys] = [lines(0), lines(1)];
  const size = xs.length * ys.length;
  const grid = {
    xs,
    ys,
    right: new Float64Array(size),
    down: new Float64Array(size),
  };
  for (const { box } of near) addShape(grid, box, SHAPE_COST, CLEARANCE);
  for (const end of [job.source, job.target])
    if (end !== job.outer) addShape(grid, end.box, OWN_COST, OWN_CLEARANCE);
  for (const stretch of known)
    if (isIn(stretch, view)) addBarrier(grid, stretch, EDGE_COST);
  if (job.narrow) addBarrier(grid, job.narrow, NARROW_COST);
  sumUp(grid.right, xs.length);
  sumUp(grid.down, xs.length);
  addLengths(grid, limit);
  return grid;
}

function isIn({ axis, at, from, to }: Stretch, view: Box): boolean {
  const [across, along] = [rangeOf(view, axis), rangeOf(view, otherAxis(axis))];
  return at >= across[0] && at <= across[1] && to > along[0] && from < along[1];
}

function linesAlong(
  job: Job,
  near: readonly Obstacle[],
  {
    axis,
    view,
    most,
    else: fewer = most,
  }: Omit<Extent, "limit"> & { axis: Axis },
): Float64Array {
  const own = [job.source, job.target].map(({ box }) => rangeOf(box, axis));
  const inner = job.outer ? rangeOf(job.outer.box, axis) : undefined;
  const placed = [job.source, job.target].flatMap(({ placed }) =>
    placed ? [placed.point[axis]] : [],
  );
  const [first, last] = rangeOf(view, axis);
  const needed = [
    first,
    last,
    ...own.flatMap(([from, to]) => [from, to, (from + to) / 2]),
    ...middlesOf(own.flat()),
    ...own.flatMap(([from, to]) => [from - BESIDE, to + BESIDE]),
    ...(inner ? [inner[0] + BESIDE, inner[1] - BESIDE] : []),
    ...placed,
  ];
  const further = near.flatMap(({ beside }) => beside[axis]);
  const isInView = (at: number) => at >= first && at <= last;
  const some = freest(
    further.filter(({ at }) => isInView(at)),
    most,
    fewer,
  );
  const all = [...needed.filter(isInView), ...some.map(({ at }) => at)];
  return Float64Array.from(new Set(all.map(round))).sort();
}

/** All lines, or `fewer` if there are too many: of neighbouring ones, the one that is blocked least. */
function freest(
  lines: readonly Line[],
  most: number,
  fewer: number,
): readonly Line[] {
  if (lines.length <= most) return lines;
  const chosen: Line[] = [];
  for (const [i, line] of lines.toSorted((a, b) => a.at - b.at).entries()) {
    const group = Math.floor((i * fewer) / lines.length);
    const present = chosen[group];
    if (!present || line.blocked < present.blocked) chosen[group] = line;
  }
  return chosen;
}

/** The middles between neighbouring positions: of a part that two shapes share, or of the gap between them. */
function middlesOf(positions: readonly number[]): number[] {
  const sorted = positions.toSorted((a, b) => a - b);
  return sorted.slice(1).map((at, i) => (at + (sorted[i] ?? at)) / 2);
}

/** The index of the first line at `value` or after it. */
export function indexOf(lines: Float64Array, value: number): number {
  let [low, high] = [0, lines.length];
  while (low < high) {
    const middle = (low + high) >> 1;
    if ((lines[middle] ?? Infinity) < value) low = middle + 1;
    else high = middle;
  }
  return low;
}

/** Adds a cost to the steps along an axis, for a range of positions along it and one across. */
interface Area {
  along: [number, number];
  across: [number, number];
}

function addShape(grid: Grid, box: Box, cost: number, clearance: number): void {
  for (const axis of [0, 1] as const) {
    const across = rangeOf(box, otherAxis(axis));
    const along = inside(rangeOf(box, axis), TOUCH);
    addCost(grid, axis, { along, across: inside(across, TOUCH) }, cost);
    const close = { along, across: inside(across, TOUCH - clearance) };
    addCost(grid, axis, close, CLOSE_COST);
  }
}

const inside = ([from, to]: [number, number], depth: number) =>
  [from + depth, to - depth] satisfies [number, number];

/** A cost for each way across a stretch. */
function addBarrier(
  grid: Grid,
  { axis, at, from, to }: Stretch,
  cost: number,
): void {
  // The step that reaches the stretch from the left or from above.
  const along: [number, number] = [at - 1e-6, at - 1e-6];
  addCost(grid, axis, { along, across: inside([from, to], TOUCH) }, cost);
}

/**
 * Notes a cost at the corners of the area only; `sumUp` spreads it over all steps in there. So a large shape
 * takes no longer than a small one.
 */
function addCost(
  { xs, ys, right, down }: Grid,
  axis: Axis,
  { along, across }: Area,
  cost: number,
): void {
  const [steps, rows] = axis === 0 ? [xs, ys] : [ys, xs];
  const costs = axis === 0 ? right : down;
  // A step belongs to the line before it.
  const start = indexOf(steps, along[0]);
  const last = along[1] === along[0] ? start : indexOf(steps, along[1]);
  const first = Math.max(0, start - 1);
  if (first >= last) return;
  const [low, high] = [indexOf(rows, across[0]), indexOf(rows, across[1])];
  if (low >= high) return;
  const [one, row] = axis === 0 ? [1, xs.length] : [xs.length, 1];
  const add = (step: number, line: number, value: number) => {
    if (step < steps.length && line < rows.length)
      costs[step * one + line * row] =
        (costs[step * one + line * row] ?? 0) + value;
  };
  add(first, low, cost);
  add(last, low, -cost);
  add(first, high, -cost);
  add(last, high, cost);
}

/** Every value becomes the sum of all values above and to the left of it. */
function sumUp(values: Float64Array, width: number): void {
  for (let i = 0; i < values.length; i += width) {
    let sum = 0;
    for (let k = i; k < i + width; k++) {
      sum += values[k] ?? 0;
      values[k] = sum + (values[k - width] ?? 0);
    }
  }
}

function addLengths({ xs, ys, right, down }: Grid, limit: number): void {
  const width = xs.length;
  for (let i = 0; i < right.length; i++) {
    const column = i % width;
    const row = (i - column) / width;
    const [across, along] = [right[i] ?? 0, down[i] ?? 0];
    const [x, y] = [xs[column] ?? 0, ys[row] ?? 0];
    right[i] =
      across < limit ? across + (xs[column + 1] ?? Infinity) - x : Infinity;
    down[i] = along < limit ? along + (ys[row + 1] ?? Infinity) - y : Infinity;
  }
}
