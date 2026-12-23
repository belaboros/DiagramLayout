// The rules of spec 0008 for the routes of the algorithm "orthogonal", checked from their definition.
import type {
  LayoutEdge,
  LayoutInput,
  LayoutShape,
  Point,
  Routes,
} from "../src/index.ts";
import { contains, runsThrough } from "./crossed-shapes.ts";
import { distanceToOutline, lengthOf } from "./support.ts";

/** Outlines are sampled and routes are rounded to 0.01. */
const NEAR = 0.05;

interface Stretch {
  id: string;
  isVertical: boolean;
  at: number;
  from: number;
  to: number;
}

/** The horizontal and vertical stretches of a route. */
const stretchesOf = (id: string, route: readonly Point[]): Stretch[] =>
  route.slice(1).map(([x, y], i) => {
    const [fromX, fromY] = route[i] ?? [x, y];
    const isVertical = x === fromX;
    const ends = isVertical ? [fromY, y] : [fromX, x];
    return {
      id,
      isVertical,
      at: isVertical ? x : y,
      from: Math.min(...ends),
      to: Math.max(...ends),
    };
  });

export const isRightAngled = (route: readonly Point[]) =>
  route.slice(1).every(([x, y], i) => {
    const [fromX, fromY] = route[i] ?? [NaN, NaN];
    return (x === fromX) !== (y === fromY);
  });

/** The broken rules of FR-2 and FR-6, as text that names the edge. */
export function brokenOrthogonalRules(
  { shapes, edges }: LayoutInput,
  routes: Routes,
): string[] {
  const byId = new Map(shapes.map((shape) => [shape.id, shape]));
  return edges.flatMap((edge) => {
    const [source, target] = [byId.get(edge.source), byId.get(edge.target)];
    const route = routes[edge.id];
    if (!source || !target || !route) return [`${edge.id}: no route`];
    return problemsOf(route, source, target).map(
      (problem) => `${edge.id}: ${problem} ${JSON.stringify(route)}`,
    );
  });
}

function problemsOf(
  route: readonly Point[],
  source: LayoutShape,
  target: LayoutShape,
): string[] {
  const isOff = (point: Point | undefined, shape: LayoutShape) =>
    !point || distanceToOutline(point, shape) > NEAR;
  // Inside the outer one of two nested shapes is where the route belongs.
  const crossesOwn = [source, target].some((shape, i) => {
    const other = i === 0 ? target : source;
    const isOuter = shape !== other && contains(shape, other);
    return !isOuter && runsThrough(route, shape, NEAR);
  });
  const checks: [problem: string, isBroken: boolean][] = [
    ["is not right-angled", !isRightAngled(route)],
    ["starts off its outline", isOff(route.at(0), source)],
    ["ends off its outline", isOff(route.at(-1), target)],
    ["runs through its own shape", crossesOwn],
    [
      "is a loop that is hardly visible",
      source === target && lengthOf(route) < 30,
    ],
  ];
  return checks.filter(([, isBroken]) => isBroken).map(([problem]) => problem);
}

/** Pairs of parallel stretches of different edges that run beside each other closer than `gap`. */
export function closeStretches(
  edges: readonly LayoutEdge[],
  routes: Routes,
  gap: number,
): string[] {
  const all = edges.flatMap(({ id }) => stretchesOf(id, routes[id] ?? []));
  return all.flatMap((one, i) =>
    all
      .slice(i + 1)
      .filter(
        (other) =>
          other.id !== one.id &&
          other.isVertical === one.isVertical &&
          Math.abs(other.at - one.at) < gap &&
          Math.min(other.to, one.to) - Math.max(other.from, one.from) > 1,
      )
      .map((other) => `${one.id} beside ${other.id}`),
  );
}
