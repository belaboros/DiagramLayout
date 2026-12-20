// The present routes of the edges while the groups are searched one after the other, and how a group gets along
// with them.
import type { Line } from "./obstacles.ts";
import type { Placement } from "./places.ts";
import type { Point } from "./types.ts";

/** A line that reaches no further beyond another one only touches it: keeps rounding from making a crossing of it. */
const TOUCH = 0.02;

type ShapeIds = readonly [first: string, second: string];

/** What the other edges leave a group to work with. */
export interface Surroundings {
  /** The ends of other edges on the two shapes of the group. */
  ends: [first: Point[], second: Point[]];
  /** The routes that could cross a line of the group. */
  routes: Line[][];
}

export interface KnownRoutes {
  /** Sets the routes of a group or an edge, from the first shape to the second, in place of its earlier ones. */
  set: (
    owner: object,
    shapeIds: ShapeIds,
    routes: readonly (readonly Point[])[],
  ) => void;
  /** Everything known besides the routes of `owner`, for lines in the box around two points. */
  around: (owner: object, shapeIds: ShapeIds, box: Line) => Surroundings;
}

interface KnownRoute {
  ends: [shapeId: string, point: Point][];
  lines: Line[];
}

export function knownRoutes(): KnownRoutes {
  const known = new Map<object, KnownRoute[]>();
  return {
    set(owner, [first, second], routes) {
      const added = routes.flatMap((route): KnownRoute[] => {
        const [start, end] = [route.at(0), route.at(-1)];
        if (!start || !end) return [];
        const lines = route.slice(1).map((to, i): Line => [route[i] ?? to, to]);
        return [
          {
            ends: [
              [first, start],
              [second, end],
            ],
            lines,
          },
        ];
      });
      known.set(owner, added);
    },
    around(owner, [first, second], box) {
      const others = [...known]
        .filter(([other]) => other !== owner)
        .flatMap(([, routes]) => routes);
      const endsOn = (id: string) =>
        others.flatMap(({ ends }) =>
          ends.filter(([shapeId]) => shapeId === id).map(([, point]) => point),
        );
      return {
        ends: [endsOn(first), endsOn(second)],
        routes: others
          .map(({ lines }) => lines)
          .filter((lines) => lines.some((line) => doBoxesMeet(line, box))),
      };
    },
  };
}

/** Counts the ends of a group that are closer than `distance` to an end of another edge on the same shape. */
export function countNearEnds(
  { lines }: Placement,
  [first, second]: Surroundings["ends"],
  distance: number,
): number {
  const isNear = ([x, y]: Point, ends: readonly Point[]) =>
    ends.some(([toX, toY]) => (x - toX) ** 2 + (y - toY) ** 2 < distance ** 2);
  return lines.reduce(
    (sum, [from, to]) =>
      sum + Number(isNear(from, first)) + Number(isNear(to, second)),
    0,
  );
}

/**
 * Counts how many of the routes the lines cross, each once per line. Stops when the count is above `limit`.
 * Crossed routes move to the front of the list, because they are often in the way of the next line too.
 */
export function countCrossedRoutes(
  lines: readonly Line[],
  routes: Line[][],
  limit: number,
): number {
  let count = 0;
  for (const line of lines) {
    let front = 0;
    for (let i = 0; i < routes.length; i++) {
      const route = routes[i];
      if (!route?.some((other) => doCross(line, other))) continue;
      routes[i] = routes[front] ?? route;
      routes[front] = route;
      front += 1;
      count += 1;
      if (count > limit) return count;
    }
  }
  return count;
}

const doBoxesMeet = (line: Line, box: Line) =>
  doRangesMeet(line, box, 0) && doRangesMeet(line, box, 1);

/** Whether two lines overlap in x (0) or in y (1). */
const doRangesMeet = ([a, b]: Line, [c, d]: Line, axis: 0 | 1) =>
  Math.max(a[axis], b[axis]) >= Math.min(c[axis], d[axis]) &&
  Math.max(c[axis], d[axis]) >= Math.min(a[axis], b[axis]);

/** Whether two lines cross between their ends; touching isn't crossing. Runs for every line and route. */
const doCross = (line: Line, other: Line) =>
  isSplit(line, other) && isSplit(other, line);

/**
 * Whether the `ends` of a line are on different sides of the endless line through another one. Reads the numbers by
 * index, because taking the points apart is several times slower.
 */
function isSplit(endless: Line, ends: Line): boolean {
  const x = endless[0][0];
  const y = endless[0][1];
  const dx = endless[1][0] - x;
  const dy = endless[1][1] - y;
  const a = dx * (ends[0][1] - y) - dy * (ends[0][0] - x);
  const b = dx * (ends[1][1] - y) - dy * (ends[1][0] - x);
  if (a * b >= 0) return false;
  // Both are distances times the length of the line.
  return Math.min(a * a, b * b) > TOUCH ** 2 * (dx * dx + dy * dy);
}
