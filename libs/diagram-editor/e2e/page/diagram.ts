// The diagram the e2e pages show: three shapes and one edge with a bend and a label.
import type { Diagram, DiagramShape } from "@diagram-layout/diagram-editor";

const font = { family: "sans-serif", size: 13 };

const shape = (
  id: string,
  x: number,
  y: number,
  outline: DiagramShape["outline"],
): DiagramShape => ({
  id,
  role: "shape",
  x,
  y,
  w: 120,
  h: 60,
  outline,
  look: { fill: "#eef0f3", stroke: "#8a94a3", strokeWidth: 1.5 },
  lines: [{ text: `Shape ${id}`, font, color: "#1b2330" }],
  textAt: "middle",
});

export const diagram: Diagram = {
  shapes: [
    shape("a", 40, 40, { kind: "rect", radius: 6 }),
    shape("b", 400, 40, { kind: "ellipse" }),
    shape("c", 400, 300, { kind: "diamond" }),
  ],
  edges: [
    {
      id: "a-b",
      source: "a",
      target: "b",
      points: [
        [160, 70],
        [280, 200],
        [400, 70],
      ],
      look: {
        stroke: "#0e7490",
        strokeWidth: 1.6,
        start: "none",
        end: "triangle",
      },
      label: {
        lines: [{ text: "leads to", font, color: "#0e7490" }],
        dx: 0,
        dy: -20,
      },
    },
  ],
};
