// Random diagrams that are the same on every run.
import type {
  LayoutEdge,
  LayoutInput,
  LayoutShape,
  PlacedEnd,
} from "../src/index.ts";
import { OUTLINES, RECT } from "./support.ts";

type Random = () => number;

/** Numbers from 0 to 1 (mulberry32). */
function randomFrom(seed: number): Random {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
  };
}

/**
 * Shapes of every outline that are apart, overlap, touch or contain each other, some without width or height,
 * with single and parallel edges and self-loops. Some ends are placed.
 */
export function randomDiagram(
  seed: number,
  shapeCount = 2 + (seed % 9),
  edgeCount = shapeCount * 2,
): LayoutInput {
  const random = randomFrom(seed);
  // Positions on a grid make shapes touch and centres coincide.
  const grid = seed % 3 === 0 ? 20 : 0.001;
  const area = 150 * Math.sqrt(shapeCount);
  const shapes = Array.from({ length: shapeCount }, (_, i) =>
    randomShape(`s${String(i)}`, random, { grid, area }),
  );
  const edges = Array.from({ length: edgeCount }, (_, i): LayoutEdge => ({
    ...randomEdge(i, shapes, random),
    ...(random() < 0.3 && { placed: { source: randomEnd(random) } }),
    ...(random() < 0.1 && { placed: { target: randomEnd(random) } }),
  }));
  return { shapes, edges };
}

/** Shapes of every outline whose boxes are at least 24 units apart with single and parallel edges. */
export function spacedDiagram(
  seed: number,
  shapeCount = 4 + (seed % 17),
  edgeCount = Math.round(shapeCount * 1.5),
): LayoutInput {
  const random = randomFrom(seed);
  const columns = Math.ceil(Math.sqrt(shapeCount));
  const [cellW, cellH, gap] = [180, 120, 24];
  const shapes = Array.from({ length: shapeCount }, (_, i): LayoutShape => {
    const w = 20 + random() * (cellW - gap - 20);
    const h = 20 + random() * (cellH - gap - 20);
    const [, outline] = pick(OUTLINES, random);
    const [column, row] = [i % columns, Math.floor(i / columns)];
    const x = column * cellW + random() * (cellW - gap - w);
    const y = row * cellH + random() * (cellH - gap - h);
    return { id: `s${String(i)}`, x, y, w, h, outline };
  });
  const edges = Array.from({ length: edgeCount }, (_, i) =>
    randomEdge(i, shapes, random),
  );
  return { shapes, edges };
}

const randomEdge = (
  i: number,
  shapes: readonly LayoutShape[],
  random: Random,
): LayoutEdge => ({
  id: `e${String(i)}`,
  source: pick(shapes, random).id,
  target: pick(shapes, random).id,
});

function pick<T>(items: readonly T[], random: Random): T {
  const item = items[Math.floor(random() * items.length)];
  if (item === undefined) throw new Error("Nothing to pick from");
  return item;
}

function randomShape(
  id: string,
  random: Random,
  { grid, area }: { grid: number; area: number },
): LayoutShape {
  const upTo = (limit: number) => Math.round((random() * limit) / grid) * grid;
  const isFrame = random() < 0.15;
  const size = isFrame ? area : 160;
  const [, outline] = pick(OUTLINES, random);
  return {
    id,
    x: upTo(area),
    y: upTo(area),
    w: random() < 0.03 ? 0 : upTo(size),
    h: random() < 0.03 ? 0 : upTo(size),
    outline: isFrame ? RECT : outline,
  };
}

function randomEnd(random: Random): PlacedEnd {
  const side = pick(["top", "right", "bottom", "left"] as const, random);
  return { side, at: random() };
}
