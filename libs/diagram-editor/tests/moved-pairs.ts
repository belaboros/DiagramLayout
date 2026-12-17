// Pairs of shapes with edges between them that are the same on every run.
import type { Outline } from "@diagram-layout/edge-layouter";
import type { Diagram, DiagramShape } from "../src/index.ts";
import { edge, shape, type Box } from "./support.ts";

const OUTLINES: readonly Outline[] = [
  { kind: "rect", radius: 0 },
  { kind: "rect", radius: 8 },
  { kind: "pill" },
  { kind: "ellipse" },
  { kind: "diamond" },
];

/** Numbers from 0 to 1 (a linear congruential generator). */
function randomFrom(seed: number): () => number {
  let state = (seed * 7919 + 1) % 2 ** 31;
  return () => {
    state = (state * 48271) % (2 ** 31 - 1);
    return state / (2 ** 31 - 1);
  };
}

export interface MovedPair {
  diagram: Diagram;
  moves: { ids: string[]; dx: number; dy: number }[];
}

/** Two shapes with positions in hundredths: apart, touching, or one inside the other at its border. */
export function movedPair(seed: number): MovedPair {
  const random = randomFrom(seed);
  const between = (from: number, to: number) =>
    Math.round((from + random() * (to - from)) * 100) / 100;
  const outlined = (id: string, box: Box): DiagramShape => ({
    ...shape(id, box),
    outline: OUTLINES[Math.floor(random() * OUTLINES.length)] ?? {
      kind: "pill",
    },
  });
  const [x, y, w, h] = [
    between(-300, 300),
    between(-300, 300),
    between(60, 160),
    between(60, 160),
  ];
  const second: Box[] = [
    [x + w + between(5, 300), y + between(-200, 200), 70.35, 40.15],
    [x + w, y, between(20, 90), h],
    [x, y + between(5, 20), w / 4, h / 4],
    [x, y + 15.5, w, between(10, 30)],
    [x + between(1, 9), y + h - 20.2, w - 9, 20.2],
    [x + w - 20.3, y + 2.3, 70.1, h - 4.6],
    [x + 12.1, y + 10, w - 24.2, between(10, 30)],
  ];
  const shapes = [
    outlined("a", [x, y, w, h]),
    outlined("b", second[seed % second.length] ?? [0, 0, 1, 1]),
  ];
  const edges = Array.from({ length: 1 + (seed % 4) }, (_, i) =>
    edge(`e${String(i)}`, i % 2 ? "b" : "a", i % 2 ? "a" : "b", [
      [0, 0],
      [1, 1],
    ]),
  );
  const moves = Array.from({ length: 3 }, () => ({
    ids: ["a", "b"],
    dx: random() * 400 - 200,
    dy: random() * 400 - 200,
  }));
  return { diagram: { shapes, edges }, moves };
}
