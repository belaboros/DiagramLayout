// The general rules of spec 0001, FR-32, for any diagram: those for every algorithm, and those for center-to-center
// only. Each broken rule is reported as text that names the edge.
import type {
  LayoutEdge,
  LayoutInput,
  LayoutShape,
  Point,
  Routes,
} from "../src/index.ts";
import { contains, runsThrough } from "./crossed-shapes.ts";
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

/** Rules for every algorithm. */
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

/** Further rules for center-to-center. */
export const brokenCentreRules = (input: LayoutInput, routes: Routes) =>
  bundlesOf(routedEdges(input, routes)).flatMap(problemsWithCentres);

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

/** A straight route between the outlines stays out of both shapes, or only out of the inner one. */
function crossesOwn({ source, target, route }: Omit<RoutedEdge, "edge">) {
  if (route.length !== 2) return false;
  return (
    (!contains(source, target) && runsThrough(route, source, NEAR)) ||
    (!contains(target, source) && runsThrough(route, target, NEAR))
  );
}

function problemsOf({ source, target, route }: RoutedEdge): string[] {
  const [start, end] = [route.at(0), route.at(-1)];
  if (!start || !end || route.length < 2) return ["has no visible route"];
  const isApart = () => source !== target && areSampledApart(source, target);
  const checks: [problem: string, isBroken: boolean][] = [
    ["starts off its outline", !isOn(start, source)],
    ["ends off its outline", !isOn(end, target)],
    ["is too short", lengthOf(route) < SHORTEST && !isApart()],
    ["is a loop between separate shapes", route.length > 2 && isApart()],
    ["runs through its own shape", crossesOwn({ source, target, route })],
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

/** Parallel edges are all straight or all loops; straight ones are parallel and evenly spaced. */
function problemsOfBundle(bundle: RoutedEdge[]): string[] {
  const lines = straightRoutes(bundle);
  if (lines.length === 0) return distinct(bundle);
  const ids = idsOf(bundle);
  if (lines.length < bundle.length) return [`${ids}: some are loops`];
  // The longest one, because rounding turns it least.
  const [reference] = lines.toSorted((a, b) => lengthOf(b) - lengthOf(a));
  if (!reference || lengthOf(reference) < 1) return distinct(bundle);
  const { isParallel, starts } = offsetsFrom(reference, lines);
  const [first = NaN, last = NaN] = [starts.at(0), starts.at(-1)];
  const step = lines.length > 1 ? (last - first) / (lines.length - 1) : 0;
  const isEven = starts.every((offset, i) => isNear(offset, first + i * step));
  return [
    ...(isParallel ? [] : [`${ids}: not parallel`]),
    ...(isEven ? [] : [`${ids}: not evenly spaced`]),
    ...(step < GAP + NEAR ? [] : [`${ids}: too far apart`]),
    ...distinct(bundle),
  ];
}

/** Straight lines lie along the centre line and evenly on both sides of it; a single one lies on it. */
function problemsWithCentres(bundle: RoutedEdge[]): string[] {
  const lines = straightRoutes(bundle);
  const [first] = bundle;
  if (!first || lines.length === 0) return [];
  const centres: Line = [centreOf(first.source), centreOf(first.target)];
  if (Math.hypot(...minus(...centres)) < 1) return [];
  const { isParallel, starts } = offsetsFrom(centres, lines);
  const isAround = starts.every((offset, i) =>
    isNear(offset, -(starts.at(-1 - i) ?? NaN)),
  );
  const ids = idsOf(bundle);
  return [
    ...(isParallel ? [] : [`${ids}: not along the centre line`]),
    ...(isAround ? [] : [`${ids}: not evenly around the centre line`]),
  ];
}

type Line = [Point, Point];

const straightRoutes = (bundle: RoutedEdge[]): Line[] =>
  bundle.flatMap(({ route: [start, end, ...more] }) =>
    start && end && more.length === 0 ? [[start, end]] : [],
  );

const idsOf = (bundle: RoutedEdge[]) =>
  bundle.map(({ edge }) => edge.id).join(", ");

/** Where the lines start beside another line, in order, and whether all are parallel to it. */
function offsetsFrom(line: Line, lines: Line[]) {
  const offsets = lines
    .map(([start, end]) => [offsetFrom(line, start), offsetFrom(line, end)])
    .toSorted(([a = 0], [b = 0]) => a - b);
  return {
    isParallel: offsets.every(([a = NaN, b = NaN]) => isNear(a, b)),
    starts: offsets.map(([a = NaN]) => a),
  };
}

const isNear = (a: number, b: number) => Math.abs(a - b) < 2 * NEAR;
const minus = ([ax, ay]: Point, [bx, by]: Point): Point => [ax - bx, ay - by];

/** Distance from the endless line through two points, with a sign for its side. */
function offsetFrom([a, b]: Line, point: Point): number {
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
  return [`${idsOf(bundle)}: the same route`];
}
