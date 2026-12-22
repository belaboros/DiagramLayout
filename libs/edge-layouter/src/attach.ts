// The route of one edge whose ends are placed, or whose bend points stay.
import { exitPoint } from "./crossing.ts";
import { directionTo, lanesBetween, SHORTEST } from "./lanes.ts";
import { loopAround } from "./loop-around.ts";
import { areApart } from "./overlap.ts";
import { pointOfEnd } from "./placed-end.ts";
import { silhouetteOf } from "./silhouette.ts";
import type { LayoutShape, PlacedEnd, Point } from "./types.ts";

/** The shape at one end of an edge, and the place of the end on it unless the end is automatic. */
export interface Attachment {
  shape: LayoutShape;
  placed: PlacedEnd | undefined;
}

/** The route without bend points. Placed ends stay, and an automatic end aims at the placed one. */
export function connect(source: Attachment, target: Attachment): Point[] {
  const first = silhouetteOf(source.shape);
  const second = silhouetteOf(target.shape);
  const placed = source.placed ?? target.placed;
  if (!placed)
    return lanesBetween(first, second, { count: 1, gap: 0 })[0] ?? [];
  if (source.shape.id !== target.shape.id) {
    const line = straightLine(source, target);
    if (lengthOf(line) >= SHORTEST || areApart(first, second)) return line;
  }
  const loopEnd = ({ shape, placed: own }: Attachment) => {
    const end = own ?? besides(placed);
    return { point: pointOfEnd(end, shape), side: end.side };
  };
  return loopAround([first, second], loopEnd(source), loopEnd(target));
}

/** Both ends for a route with bend points; an automatic end aims at the nearest one. */
export function attachTo(
  bends: readonly [Point, ...Point[]],
  source: Attachment,
  target: Attachment,
): { start: Point; end: Point } {
  return {
    start: endTowards(bends[0], source),
    end: endTowards(bends.at(-1) ?? bends[0], target),
  };
}

/** At least one of the ends is placed. */
function straightLine(source: Attachment, target: Attachment): [Point, Point] {
  const start = source.placed && pointOfEnd(source.placed, source.shape);
  const end = target.placed && pointOfEnd(target.placed, target.shape);
  const aim = start ?? end ?? [0, 0];
  return [start ?? endTowards(aim, source), end ?? endTowards(aim, target)];
}

/** The placed end, or where the line from the centre towards `aim` leaves the shape. */
function endTowards(aim: Point, { shape, placed }: Attachment): Point {
  if (placed) return pointOfEnd(placed, shape);
  const silhouette = silhouetteOf(shape);
  return exitPoint(silhouette, [0, 0], directionTo(silhouette.centre, aim));
}

/** A place for the other end of a loop: on the same side, at the quarter point further away. */
export const besides = ({ side, at }: PlacedEnd): PlacedEnd => ({
  side,
  at: at < 0.5 ? 0.75 : 0.25,
});

const lengthOf = ([[x1, y1], [x2, y2]]: [Point, Point]) =>
  Math.hypot(x2 - x1, y2 - y1);
