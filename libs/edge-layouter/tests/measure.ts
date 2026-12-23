// Measures an algorithm with 200 shapes and 300 edges and prints the longest times in ms as JSON. speed.test.ts
// runs it as a process of its own, because recording the coverage makes the code several times slower.
// Run: node tests/measure.ts <algorithm> <seed of the random diagram> [id of the shape to drag]
// With "apart-" before the seed, the shapes of the diagram are apart.
import {
  layoutEdges,
  rerouteEdges,
  type LayoutInput,
  type Point,
} from "../src/index.ts";
import { randomDiagram, spacedDiagram } from "./random-diagrams.ts";

const RUNS = 5;
const APART = "apart-";

export interface Times {
  /** Laying out all edges. */
  all: number;
  /** Re-routing the edges of the dragged shape, by default the one that has the most. */
  step: number;
}

/** The longest of some runs. The first one, before the code is compiled, counts too. */
const longest = (run: () => void) =>
  Math.max(
    ...Array.from({ length: RUNS }, () => {
      const start = performance.now();
      run();
      return performance.now() - start;
    }),
  );

function busiestShape({ shapes, edges }: LayoutInput): string {
  const degree = (id: string) =>
    edges.filter(({ source, target }) => source === id || target === id).length;
  const [busiest] = shapes.toSorted((a, b) => degree(b.id) - degree(a.id));
  return busiest?.id ?? "";
}

function measure(algorithm: string, diagram: string, dragged?: string): Times {
  const make = diagram.startsWith(APART) ? spacedDiagram : randomDiagram;
  const input = make(Number(diagram.replace(APART, "")), 200, 300);
  const all = longest(() => layoutEdges(input, { algorithm }));
  const routes = layoutEdges(input, { algorithm });
  const edges = input.edges.map((edge) => ({
    ...edge,
    points: routes[edge.id] as Point[],
  }));
  const shape = dragged ?? busiestShape(input);
  const step = longest(() =>
    rerouteEdges({ ...input, edges }, [shape], { algorithm }),
  );
  return { all, step };
}

if (import.meta.main) {
  const [algorithm = "", diagram = "", dragged] = process.argv.slice(2);
  console.log(JSON.stringify(measure(algorithm, diagram, dragged)));
}
