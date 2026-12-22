// The diagram the e2e pages show: three shapes and one edge with a bend and a label.
import type {
  Diagram,
  DiagramEdge,
  DiagramShape,
} from "@diagram-layout/diagram-editor";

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

const BIG = { columns: 25, rows: 20, edges: 800 };

/** `mount.html?big`: 500 shapes on a grid and 800 labelled edges between neighbours (spec 0006, AC-12). */
export function bigDiagram(): Diagram {
  const shapes: DiagramShape[] = [];
  for (let row = 0; row < BIG.rows; row += 1)
    for (let column = 0; column < BIG.columns; column += 1)
      shapes.push(
        shape(`s${String(shapes.length)}`, column * 200, row * 120, {
          kind: "rect",
          radius: 6,
        }),
      );
  const edges: DiagramEdge[] = [];
  for (let at = 0; at < BIG.edges; at += 1) {
    const from = shapes[at % shapes.length];
    const to = shapes[(at + (at % 2 === 0 ? 1 : BIG.columns)) % shapes.length];
    if (!from || !to) break;
    edges.push({
      id: `e${String(at)}`,
      source: from.id,
      target: to.id,
      points: [
        [from.x + from.w / 2, from.y + from.h / 2],
        [to.x + to.w / 2, to.y + to.h / 2],
      ],
      look: {
        stroke: "#5b6575",
        strokeWidth: 1.5,
        start: "none",
        end: "triangle",
      },
      label: {
        lines: [{ text: `edge ${String(at)}`, font, color: "#5b6575" }],
        dx: 0,
        dy: -10,
      },
    });
  }
  return { shapes, edges };
}
