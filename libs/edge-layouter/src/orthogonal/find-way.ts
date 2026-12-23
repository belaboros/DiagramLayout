// The cheapest right-angled way on a grid (A*). A place in the search is a crossing together with the direction
// in which the way runs there, so that bends have a cost.
import type { Box } from "../box.ts";
import type { Point } from "../types.ts";
import { withoutNeedless } from "./job.ts";
import type { Grid } from "./lines.ts";

/** Up, right, down and left; the opposite direction is 2 further. */
export type Direction = 0 | 1 | 2 | 3;

/** A crossing on the border of a shape where a way may start or end, and the direction it has there. */
export interface Gate {
  column: number;
  row: number;
  direction: Direction;
  cost: number;
}

const BEND_COST = 150;
const NONE = -1;
/** Costs closer together than this count as equal. */
const SAME = 1e-6;

export interface Ways {
  starts: readonly Gate[];
  targets: readonly Gate[];
  /** The box around the targets, unless the way leads outwards to it. */
  aim: Box | undefined;
  /** How far the cost may be from the lowest one, which makes a search faster whose costs are high. */
  inexact: number;
}

/** The points of the cheapest way, or, if there is none, whether a wider grid could have one. */
export type Found =
  { points: Point[] } | { points: undefined; isOpen: boolean };

export function findWay(
  grid: Grid,
  { starts, targets, aim, inexact }: Ways,
): Found {
  const { xs, ys, right, down } = grid;
  const width = xs.length;
  const nowhere = { points: undefined, isOpen: false };
  if (!targets.some((gate) => isReachable(grid, gate))) return nowhere;
  const placeOf = ({ column, row, direction }: Gate) =>
    (row * width + column) * 4 + direction;
  const costs = new Float64Array(width * ys.length * 4).fill(Infinity);
  const before = new Int32Array(costs.length).fill(NONE);
  /** For each crossing, the lowest cost in any direction. */
  const cheapest = new Float64Array(right.length).fill(Infinity);
  const isDone = new Uint8Array(costs.length);
  const queue = new Queue(inexact);
  const missing = leastCosts(grid, aim);
  const ends = new Map(targets.map((gate) => [placeOf(gate), gate.cost]));
  for (const gate of starts) {
    const place = placeOf(gate);
    costs[place] = gate.cost;
    queue.add(place, gate.cost + missing(place >> 2, gate.direction));
  }
  /** The place after all others, reached through the end of the cheapest way. */
  const arrival = costs.length;
  let [best, last] = [Infinity, NONE];

  /** From a crossing to the next one up, right, down and left. */
  const offsets = [-width, 1, width, -1];
  const goOn = (place: number, direction: number) => {
    const from = place >> 2;
    const to = from + (offsets[direction] ?? 0);
    const step = Math.min(from, to);
    const length = (direction % 2 === 1 ? right[step] : down[step]) ?? Infinity;
    if (length === Infinity) return;
    const bend = direction === (place & 3) ? 0 : BEND_COST;
    const cost = (costs[place] ?? 0) + length + bend;
    const next = to * 4 + direction;
    if (cost >= (costs[next] ?? 0) - SAME) return;
    // A cheaper way to this crossing may as well turn there.
    const least = cheapest[to] ?? Infinity;
    if (cost >= least + BEND_COST - SAME && !ends.has(next)) return;
    if (cost < least) cheapest[to] = cost;
    costs[next] = cost;
    before[next] = place;
    queue.add(next, cost + missing(to, direction));
  };

  for (let place = queue.take(); place !== undefined; place = queue.take()) {
    if (place === arrival) break;
    if (isDone[place]) continue;
    isDone[place] = 1;
    // A way starts with a straight step away from its shape, so it can't end where it starts.
    const isStart = before[place] === NONE;
    const end = isStart ? undefined : ends.get(place);
    const cost = (costs[place] ?? 0) + (end ?? Infinity);
    if (cost < best) {
      [best, last] = [cost, place];
      queue.add(arrival, cost);
    }
    const direction = place & 3;
    goOn(place, direction);
    if (isStart) continue;
    goOn(place, (direction + 1) % 4);
    goOn(place, (direction + 3) % 4);
  }

  if (last !== NONE) return { points: pointsTo(last, before, grid) };
  return { points: undefined, isOpen: reachesBorder(isDone, width) };
}

/** The points from the start to a place. */
function pointsTo(last: number, before: Int32Array, { xs, ys }: Grid): Point[] {
  const points: Point[] = [];
  for (let place = last; place !== NONE; place = before[place] ?? NONE) {
    const at = place >> 2;
    const column = at % xs.length;
    points.push([xs[column] ?? 0, ys[(at - column) / xs.length] ?? 0]);
  }
  return withoutNeedless(points.toReversed());
}

/** Whether the last step to a gate is possible. */
function isReachable(
  { xs, right, down }: Grid,
  { column, row, direction }: Gate,
): boolean {
  const at = row * xs.length + column;
  const before = [at, at - 1, at - xs.length, at][direction] ?? -1;
  const step = direction % 2 === 1 ? right[before] : down[before];
  return (step ?? Infinity) < Infinity;
}

/** Whether a search got to the first or last line in any direction. */
function reachesBorder(isDone: Uint8Array, width: number): boolean {
  const columns = width * 4;
  const last = isDone.length - columns;
  return isDone.some((done, place) => {
    const column = place % columns;
    const isBorder =
      place < columns || place >= last || column < 4 || column >= columns - 4;
    return done === 1 && isBorder;
  });
}

/** The cost that is at least left to the aim, for its distance and the bends on the way. */
function leastCosts({ xs, ys }: Grid, aim: Box | undefined) {
  if (!aim) return () => 0;
  const across = xs.map((x) => distanceTo(aim.left, aim.right, x));
  const down = ys.map((y) => distanceTo(aim.top, aim.bottom, y));
  return (at: number, direction: number) => {
    const column = at % xs.length;
    const x = across[column] ?? 0;
    const y = down[(at - column) / xs.length] ?? 0;
    const isAcross = direction % 2 === 1;
    const ahead = (isAcross ? x : y) * (direction % 3 === 0 ? -1 : 1);
    const aside = isAcross ? y : x;
    const bends = aside === 0 ? 0 : 1;
    return Math.abs(x) + Math.abs(y) + BEND_COST * (ahead < 0 ? 2 : bends);
  };
}

/** From a position to a range: below 0 if the range is at smaller positions. */
const distanceTo = (from: number, to: number, at: number) =>
  Math.max(0, from - at) + Math.min(0, to - at);

/**
 * Gives back the places by rising value, exact to `width`. No value may be lower than the one taken last, so a list
 * for each range of that width does, which is much faster than a heap.
 */
class Queue {
  readonly #width: number;
  /** For each range, the entry added last. */
  #last = new Int32Array(8192).fill(NONE);
  /** For each entry, its place and the entry added before it to the same list. */
  readonly #places: number[] = [];
  readonly #previous: number[] = [];
  #now = 0;
  #size = 0;

  constructor(width: number) {
    this.#width = width;
  }

  add(place: number, value: number): void {
    const at = Math.max(this.#now, Math.floor(value / this.#width));
    if (at >= this.#last.length) this.#grow(at);
    this.#previous.push(this.#last[at] ?? NONE);
    this.#last[at] = this.#places.length;
    this.#places.push(place);
    this.#size += 1;
  }

  take(): number | undefined {
    if (this.#size === 0) return undefined;
    this.#size -= 1;
    while (this.#last[this.#now] === NONE) this.#now += 1;
    const entry = this.#last[this.#now] ?? NONE;
    this.#last[this.#now] = this.#previous[entry] ?? NONE;
    return this.#places[entry];
  }

  #grow(at: number): void {
    const wider = new Int32Array(2 * at).fill(NONE);
    wider.set(this.#last);
    this.#last = wider;
  }
}
