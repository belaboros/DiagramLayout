import { LOOKS } from "./looks.ts";
import type {
  Diagram,
  DiagramEdge,
  DiagramShape,
  FrameSizes,
  GridSizes,
} from "../src/index.ts";

export type Box = [x: number, y: number, w: number, h: number];

export const ROUTING = { algorithm: "center-to-center" };
export const ORTHOGONAL = { algorithm: "orthogonal" };
export const IMPROVED = { algorithm: "center-to-center-improved" };

const base = (id: string, [x, y, w, h]: Box, parent?: string) => ({
  id,
  x,
  y,
  w,
  h,
  outline: { kind: "rect" as const, radius: 0 },
  look: LOOKS.shape,
  lines: [],
  textAt: "middle" as const,
  ...(parent === undefined ? {} : { parent }),
});

export const shape = (
  id: string,
  box: Box,
  parent?: string,
  role: "shape" | "bar" | "heading" | "container" = "shape",
): DiagramShape => ({ ...base(id, box, parent), role });

/** 10 around the members, and a label band of 20 below them. */
const FRAME_SIZES: FrameSizes = {
  padding: 10,
  labelBand: 20,
  labelSide: "bottom",
  minWidth: 60,
  empty: { w: 80, h: 50 },
};

export const frame = (
  id: string,
  box: Box,
  parent?: string,
  sizes: Partial<FrameSizes> = {},
): DiagramShape => ({
  ...base(id, box, parent),
  role: "frame",
  frame: { ...FRAME_SIZES, ...sizes },
});

/** A grid of the smallest size 130 x 100 with the columns c1 and c2 and the row r1. */
export const grid = (
  id: string,
  box: Box,
  parent?: string,
  sizes: Partial<GridSizes> = {},
): DiagramShape => ({
  ...base(id, box, parent),
  role: "grid",
  grid: {
    columns: ["c1", "c2"],
    rows: ["r1"],
    headings: {
      columns: { id: "hc", thickness: 12 },
      rows: { id: "hr", thickness: 14 },
    },
    insets: { side: 10, top: 10, bottom: 30 },
    strips: { top: 16, left: 18 },
    names: { w: 20, h: 14 },
    gap: 4,
    min: { w: 130, h: 100 },
    ...sizes,
  },
});

export const edge = (
  id: string,
  source: string,
  target: string,
  points: DiagramEdge["points"],
  more: Partial<DiagramEdge> = {},
): DiagramEdge => ({ id, source, target, points, look: LOOKS.edge, ...more });

function found<T extends { id: string }>(elements: readonly T[], id: string) {
  const element = elements.find((one) => one.id === id);
  if (!element) throw new Error(`No element "${id}"`);
  return element;
}

export const edgeOf = ({ edges }: Diagram, id: string) => found(edges, id);
export const pointsOf = (diagram: Diagram, id: string) =>
  edgeOf(diagram, id).points;

/** The ids of the edges with a slanted stretch. */
export const slanted = ({ edges }: Diagram): string[] =>
  edges
    .filter(({ points }) =>
      points.some(([x, y], i) => {
        const [nextX, nextY] = points[i + 1] ?? [x, y];
        return x !== nextX && y !== nextY;
      }),
    )
    .map(({ id }) => id);

export const boxOf = ({ shapes }: Diagram, id: string): Box => {
  const { x, y, w, h } = found(shapes, id);
  return [x, y, w, h];
};
