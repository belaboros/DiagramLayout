import type { EdgeLabel, EdgeLook, ShapeLook } from "../src/index.ts";

const FONT = { family: "sans-serif", size: 12 };

export const LOOKS: { shape: ShapeLook; edge: EdgeLook } = {
  shape: { fill: "#fff", stroke: "#000", strokeWidth: 1 },
  edge: { stroke: "#000", strokeWidth: 1, start: "none", end: "arrow" },
};

export const label = (dx: number, dy: number): EdgeLabel => ({
  lines: [{ text: "label", font: FONT, color: "#000" }],
  dx,
  dy,
});
