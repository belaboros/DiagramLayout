// The general rules of FR-32, for any diagram laid out center-to-center. Each broken rule is reported as text
// that names the edge.
import type {
  LayoutEdge,
  LayoutInput,
  LayoutShape,
  Point,
  Routes,
} from "../src/index.ts";
import {
  areSampledApart,
  centreOf,
  distanceToLine,
  distanceToOutline,
  lengthOf,
} from "./support.ts";

const GAP = 12;
const SHORTEST = 10;
/** Outlines are sampled and routes are rounded to 0.01. */
const NEAR = 0.05;

interface RoutedEdge {
  edge: LayoutEdge;
  source: LayoutShape;
  target: LayoutShape;
  route: Point[];
}

export function brokenRules(input: LayoutInput, routes: Routes): string[] {
  const routed = routedEdges(input, routes);
  const missing = input.edges.length - routed.length;
  return [
    ...(missing > 0 ? [`${String(missing)} edges have no route`] : []),
    ...routed.flatMap((one) =>
      problemsOf(one).map((problem) => `${one.edge.id}: ${problem}`),
    ),
    ...bundlesOf(routed).flatMap(problemsOfBundle),
  ];
}

function routedEdges({ shapes, edges }: LayoutInput, routes: Routes) {
  const byId = new Map(shapes.map((shape) => [shape.id, shape]));
  return edges.flatMap((edge): RoutedEdge[] => {
    const [source, target] = [byId.get(edge.source), byId.get(edge.target)];
    const route = routes[edge.id];
    return source && target && route ? [{ edge, source, target, route }] : [];
  });
}

const isOn = (point: Point, shape: LayoutShape) =>
  distanceToOutline(point, shape) < NEAR;

function problemsOf({ source, target, route }: RoutedEdge): string[] {
  const [start, end] = [route.at(0), route.at(-1)];
  if (!start || !end || route.length < 2) return ["has no visible route"];
  const isApart = () => source !== target && areSampledApart(source, target);
  const checks: [problem: string, isBroken: boolean][] = [
    ["starts off its outline", !isOn(start, source)],
    ["ends off its outline", !isOn(end, target)],
    ["is too short", lengthOf(route) < SHORTEST && !isApart()],
    ["is a loop between separate shapes", route.length > 2 && isApart()],
    ["has neither 2 nor 4 points", route.length !== 2 && route.length !== 4],
  ];
  return checks.filter(([, isBroken]) => isBroken).map(([problem]) => problem);
}

/** The edges between the same two shapes. */
function bundlesOf(routed: RoutedEdge[]): RoutedEdge[][] {
  const bundles = new Map<string, RoutedEdge[]>();
  for (const one of routed) {
    const { source, target } = one.edge;
    const key = JSON.stringify(
      source < target ? [source, target] : [target, source],
    );
    bundles.set(key, [...(bundles.get(key) ?? []), one]);
  }
  return [...bundles.values()];
}

/** Straight lines lie evenly and symmetrically around the centre line; a single one lies on it. */
function problemsOfBundle(bundle: RoutedEdge[]): string[] {
  const lines = bundle.filter(({ route }) => route.length === 2);
  const [first] = lines;
  if (!first) return distinct(bundle);
  const ids = bundle.map(({ edge }) => edge.id).join(", ");
  if (lines.length < bundle.length) return [`${ids}: some are loops`];
  const centres = [centreOf(first.source), centreOf(first.target)] as const;
  if (Math.hypot(...minus(...centres)) < 1) return distinct(bundle);
  const offsets = lines
    .map(({ route: [start = [NaN, NaN], end = [NaN, NaN]] }) => [
      offsetFrom(centres, start),
      offsetFrom(centres, end),
    ])
    .toSorted(([a = 0], [b = 0]) => a - b);
  const isParallel = offsets.every(([a = NaN, b = NaN]) => isNear(a, b));
  const starts = offsets.map(([a = NaN]) => a);
  const step = starts.length > 1 ? (starts[1] ?? NaN) - (starts[0] ?? NaN) : 0;
  const isEven = starts.every((offset, i) =>
    isNear(offset, (i - (starts.length - 1) / 2) * step),
  );
  return [
    ...(isParallel ? [] : [`${ids}: not parallel to the centre line`]),
    ...(isEven ? [] : [`${ids}: not evenly around the centre line`]),
    ...(step < GAP + NEAR ? [] : [`${ids}: too far apart`]),
    ...distinct(bundle),
  ];
}

const isNear = (a: number, b: number) => Math.abs(a - b) < 2 * NEAR;
const minus = ([ax, ay]: Point, [bx, by]: Point): Point => [ax - bx, ay - by];

/** Distance from the line through both centres, with a sign for its side. */
function offsetFrom([a, b]: readonly [Point, Point], point: Point): number {
  const [[dx, dy], [px, py]] = [minus(b, a), minus(point, a)];
  return Math.sign(px * dy - py * dx) * distanceToLine(point, a, b);
}

/** Edges between shapes without any size can't be told apart. */
function distinct(bundle: RoutedEdge[]): string[] {
  const hasPoint = bundle.some(({ source, target }) =>
    [source, target].some(({ w, h }) => Math.min(w, h) < 1),
  );
  const drawn = bundle.map(({ route }) =>
    JSON.stringify(route.toSorted(([ax, ay], [bx, by]) => ax - bx || ay - by)),
  );
  if (hasPoint || new Set(drawn).size === drawn.length) return [];
  return [`${bundle.map(({ edge }) => edge.id).join(", ")}: the same route`];
}
