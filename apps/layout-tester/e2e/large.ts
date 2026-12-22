// Large draw.io diagrams for the tests of speed.
import { edge, model, vertex } from "../tests/drawio-import/support.ts";

interface LargeDiagram {
  columns: number;
  shapes: number;
  edges: number;
  /** The number of the shape that an edge starts at. */
  sourceOf: (edge: number) => number;
}

/** Shapes s0, s1, … in rows, and labelled edges e0, e1, … between shapes that are spread over them. */
export const largeModel = (large: LargeDiagram) =>
  model(
    [
      ...Array.from({ length: large.shapes }, (_, i) =>
        vertex(`s${String(i)}`, {
          value: `Shape ${String(i)}`,
          at: [
            (i % large.columns) * 160,
            Math.floor(i / large.columns) * 120,
            100,
            50,
          ],
        }),
      ),
      ...Array.from({ length: large.edges }, (_, i) => {
        const source = large.sourceOf(i);
        const step = 1 + ((i * 37) % (large.shapes - 1));
        const target = (source + step) % large.shapes;
        return edge(`e${String(i)}`, `s${String(source)} s${String(target)}`, {
          value: `Edge ${String(i)}`,
        });
      }),
    ].join(""),
  );
