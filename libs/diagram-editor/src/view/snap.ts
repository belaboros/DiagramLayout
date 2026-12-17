// Snapping while shapes are dragged, on each axis alone: to the same distance between two shapes, else to the
// border or middle of another shape, else to the grid of the canvas.
// Adapted from OntologyTools, apps/ontology-diagram-editor/src/ui/diagram/snap.ts at 9c1f0ad (Apache 2.0).
import { union } from "../edits/boxes.ts";
import type { Box } from "../model/diagram.ts";
import { CANVAS } from "./look.ts";

/** A line that shows what the dragged shapes are aligned with. */
export interface Guide {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface SnapInput {
  /** Everything that moves, at its place before the drag. */
  moving: readonly Box[];
  others: readonly Box[];
  dx: number;
  dy: number;
  /** Move only along the main direction, and without guides. */
  lockAxis: boolean;
  scale: number;
}

export interface Snapped {
  dx: number;
  dy: number;
  guides: Guide[];
}

/** Guides work from this far away, in screen pixels if zoomed out. */
const MIN_TOLERANCE = 2;

type Axis = "x" | "y";

/** A box on one axis, and its extent across it. */
interface Span {
  start: number;
  middle: number;
  end: number;
  crossStart: number;
  crossEnd: number;
}

function spanOf({ x, y, w, h }: Box, axis: Axis): Span {
  const [start, size, crossStart, cross] =
    axis === "x" ? [x, w, y, h] : [y, h, x, w];
  return {
    start,
    middle: start + size / 2,
    end: start + size,
    crossStart,
    crossEnd: crossStart + cross,
  };
}

interface Match {
  /** Where the dragged shapes start on this axis. */
  start: number;
  guides: Guide[];
}

interface AxisCase {
  axis: Axis;
  moved: Span;
  others: Span[];
  tolerance: number;
}

/** The match that moves the shapes least, if there is one within the tolerance. */
function nearest(
  { moved, tolerance }: AxisCase,
  matches: readonly Match[],
): Match | undefined {
  const distance = ({ start }: Match) => Math.abs(start - moved.start);
  let best: Match | undefined;
  for (const match of matches)
    if (
      distance(match) <= tolerance &&
      (!best || distance(match) < distance(best))
    )
      best = match;
  return best;
}

const alongAxis = (axis: Axis, at: number, from: number, to: number): Guide =>
  axis === "x"
    ? { x1: from, y1: at, x2: to, y2: at }
    : { x1: at, y1: from, x2: at, y2: to };

const acrossAxis = (axis: Axis, at: number, from: number, to: number) =>
  alongAxis(axis === "x" ? "y" : "x", at, from, to);

/** Between two shapes of the same row or column, with the same distance to both. */
function equalSpacing({ axis, moved, others }: AxisCase): Match[] {
  const mates = others.filter(
    (other) =>
      other.crossStart < moved.crossEnd && moved.crossStart < other.crossEnd,
  );
  const size = moved.end - moved.start;
  const at = (moved.crossStart + moved.crossEnd) / 2;
  return mates.flatMap((before) =>
    mates.flatMap((after) => {
      const start = Math.round((before.end + after.start - size) / 2);
      if (start <= before.end) return [];
      const guides = [
        alongAxis(axis, at, before.end, start),
        alongAxis(axis, at, start + size, after.start),
      ];
      return [{ start, guides }];
    }),
  );
}

/** Border on border, or middle on middle. */
function alignments({ axis, moved, others }: AxisCase): Match[] {
  return others.flatMap((other) => {
    const pairs = [
      [moved.start, other.start],
      [moved.start, other.end],
      [moved.end, other.start],
      [moved.end, other.end],
      [moved.middle, other.middle],
    ] as const;
    const from = Math.min(moved.crossStart, other.crossStart);
    const to = Math.max(moved.crossEnd, other.crossEnd);
    return pairs.map(([own, at]) => ({
      start: moved.start + at - own,
      guides: [acrossAxis(axis, at, from, to)],
    }));
  });
}

const onGrid = (value: number) =>
  Math.round(value / CANVAS.gridStep) * CANVAS.gridStep;

export function snapMove(input: SnapInput): Snapped {
  const { lockAxis, scale } = input;
  const bounds = union(input.moving);
  if (!bounds) return { dx: 0, dy: 0, guides: [] };
  const isWide = Math.abs(input.dx) >= Math.abs(input.dy);
  const isLocked = { x: lockAxis && !isWide, y: lockAxis && isWide };
  const dx = isLocked.x ? 0 : input.dx;
  const dy = isLocked.y ? 0 : input.dy;
  const moved = { ...bounds, x: bounds.x + dx, y: bounds.y + dy };
  const tolerance = Math.max(CANVAS.gridStep / 2, MIN_TOLERANCE / scale);

  const snapAxis = (axis: Axis): { by: number; guides: Guide[] } => {
    if (isLocked[axis]) return { by: 0, guides: [] };
    const others = input.others.map((box) => spanOf(box, axis));
    const one = { axis, moved: spanOf(moved, axis), others, tolerance };
    const match = lockAxis
      ? undefined
      : (nearest(one, equalSpacing(one)) ?? nearest(one, alignments(one)));
    const start = match?.start ?? onGrid(moved[axis]);
    return {
      by: Math.round(start - bounds[axis]),
      guides: match?.guides ?? [],
    };
  };
  const [x, y] = [snapAxis("x"), snapAxis("y")];
  return { dx: x.by, dy: y.by, guides: [...x.guides, ...y.guides] };
}
