// A group of parallel edges with everything that its search for a better place needs.
import { bundlesOf } from "./bundles.ts";
import { centredGroups, type Group } from "./center-to-center.ts";
import { obstaclesBetween, type Line } from "./obstacles.ts";
import { INEXACT, isInside } from "./overlap.ts";
import { pointOfEnd } from "./placed-end.ts";
import {
  isFacing,
  placementsAtEnd,
  placementsBetween,
  placesOn,
  type PlaceThrough,
} from "./places.ts";
import { silhouetteOf, type Silhouette } from "./silhouette.ts";
import type {
  LayoutShape,
  PlacedEnd,
  Point,
  RouteContext,
  RoutedEdge,
} from "./types.ts";

/** Parallel lines come closer together than this only if they did so center-to-center. */
const NARROWEST = 4;

export interface SearchedShape {
  shape: LayoutShape;
  silhouette: Silhouette;
}

/** The ends of a group that have to stay, on its first and on its second shape. */
type PlacedEnds = [first: PlacedEnd | undefined, second: PlacedEnd | undefined];

export interface StartingGroup extends Group {
  placed: PlacedEnds;
}

interface Prepared {
  group: StartingGroup;
  shapes: [first: SearchedShape, second: SearchedShape];
  /** The lines of center-to-center, or of the library for a placed end. */
  starting: Line[];
  /** Wanted distance between parallel lines. */
  gap: number;
}

/** A group whose ends may move. */
export interface Search extends Prepared {
  /** The shapes it could cross. */
  obstacles: Silhouette[];
  /** The box around its two shapes. */
  box: Line;
  /** The points to try on both shapes, and the lines through two of them. */
  points: [first: Point[], second: Point[]];
  placeThrough: PlaceThrough;
}

export const searchedShapes = (shapes: RouteContext["shapes"]) =>
  new Map(
    [...shapes].map(([id, shape]): [string, SearchedShape] => [
      id,
      { shape, silhouette: silhouetteOf(shape) },
    ]),
  );

/** Edges with a placed end are groups of one. All groups are in the order of their first edge ids. */
export function startingGroups(context: RouteContext): StartingGroup[] {
  const free = centredGroups(context).map((group): StartingGroup => ({
    ...group,
    placed: [undefined, undefined],
  }));
  const connected = context.connected.flatMap(connectedGroup);
  const firstId = ({ edges }: Group) => edges[0]?.id ?? "";
  return [...free, ...connected].toSorted((a, b) =>
    firstId(a) < firstId(b) ? -1 : 1,
  );
}

function connectedGroup(edge: RoutedEdge): StartingGroup[] {
  const { source, placed } = edge;
  const points = edge.points.map(([x, y]): Point => [x, y]);
  return bundlesOf([edge]).map((bundle) =>
    bundle.ends[0] === source
      ? { ...bundle, lanes: [points], placed: [placed?.source, placed?.target] }
      : {
          ...bundle,
          lanes: [points.toReversed()],
          placed: [placed?.target, placed?.source],
        },
  );
}

/** Undefined if the group can't move: a loop, or two placed ends. */
export function searchFor(
  group: StartingGroup,
  shapes: ReadonlyMap<string, SearchedShape>,
  gap: number,
): Search | undefined {
  const [first, second] = group.ends.map((id) => shapes.get(id));
  const starting = group.placed.every(Boolean)
    ? undefined
    : straightLines(group);
  if (!first || !second || !starting) return undefined;
  const prepared: Prepared = { group, shapes: [first, second], starting, gap };
  const own = [first.silhouette, second.silhouette] as const;
  return {
    ...prepared,
    obstacles: obstaclesBetween(
      ...own,
      [...shapes.values()].map(({ silhouette }) => silhouette),
    ),
    box: boxAround(own),
    points: pointsToTry(prepared),
    placeThrough: placeThroughOf(prepared),
  };
}

/** The lanes of a group, unless they are loops. */
function straightLines({ lanes }: Group): Line[] | undefined {
  const lines = lanes.flatMap(([from, to, ...more]): Line[] =>
    from && to && more.length === 0 ? [[from, to]] : [],
  );
  return lines.length === lanes.length ? lines : undefined;
}

function placeThroughOf({
  group,
  shapes,
  starting,
  gap,
}: Prepared): PlaceThrough {
  const [first, second] = [shapes[0].silhouette, shapes[1].silhouette];
  const [isFirstPlaced, isSecondPlaced] = group.placed.map(Boolean);
  if (isFirstPlaced || isSecondPlaced)
    return placementsAtEnd(first, second, isFirstPlaced === true);
  return placementsBetween(
    first,
    second,
    { count: starting.length, gap },
    Math.min(NARROWEST, distanceBetween(starting) - INEXACT),
  );
}

/** The points on the first and on the second shape, the starting ones first. A placed end is the only one. */
function pointsToTry({
  group: { placed },
  shapes: [first, second],
  starting,
}: Prepared): [first: Point[], second: Point[]] {
  return [
    placed[0]
      ? [pointOfEnd(placed[0], first.shape)]
      : [
          ...starting.map(([from]) => from),
          ...pointsOn(first, second.silhouette),
        ],
    placed[1]
      ? [pointOfEnd(placed[1], second.shape)]
      : [
          ...starting.map(([, to]) => to),
          ...pointsOn(second, first.silhouette),
        ],
  ];
}

/** The top-left and the bottom-right corner. */
function boxAround(shapes: readonly Silhouette[]): Line {
  const corner = (sign: number): Point => {
    const x = shapes.map(({ centre, halfW }) => sign * centre[0] + halfW);
    const y = shapes.map(({ centre, halfH }) => sign * centre[1] + halfH);
    return [sign * Math.max(...x), sign * Math.max(...y)];
  };
  return [corner(-1), corner(1)];
}

/** The distance between the first two of some parallel lines. */
function distanceBetween([first, second]: readonly Line[]): number {
  if (!first || !second) return 0;
  const [[x1, y1], [x2, y2]] = first;
  const [dx, dy] = [x2 - x1, y2 - y1];
  const [x, y] = [second[0][0] - x1, second[0][1] - y1];
  return Math.abs(x * dy - y * dx) / Math.hypot(dx, dy);
}

/** The places that face the other shape; all places if that one lies inside. */
function pointsOn(
  { shape, silhouette }: SearchedShape,
  other: Silhouette,
): Point[] {
  const isAround = isInside(other, silhouette);
  return placesOn(shape)
    .filter((place) => isAround || isFacing(place, other))
    .map(({ point }) => point);
}
