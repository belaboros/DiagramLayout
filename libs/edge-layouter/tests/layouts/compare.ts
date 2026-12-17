// Lays out the test diagrams with every algorithm and compares them with the approved layouts.
import {
  layoutEdges,
  listAlgorithms,
  type LayoutInput,
  type Point,
  type Routes,
} from "../../src/index.ts";
import {
  FOLDER,
  loadDiagrams,
  loadExpected,
  type LayoutName,
} from "./store.ts";

/** Results are rounded to 0.01 (ADR-1003); the rest allows for the subtraction. */
const TOLERANCE = 0.01 + 1e-6;

export interface LaidOutDiagram extends LayoutName {
  title: string;
  input: LayoutInput;
  routes: Routes;
  /** The approved layout, if there is one. */
  expected: Routes | undefined;
}

export function layOutAll(folder = FOLDER): LaidOutDiagram[] {
  return loadDiagrams(folder).flatMap(({ name, title, input, keep }) =>
    listAlgorithms().map(({ id: algorithm }) => ({
      name,
      algorithm,
      title,
      input,
      routes: layoutEdges(input, { algorithm, keep }),
      expected: loadExpected({ name, algorithm }, folder),
    })),
  );
}

/** The ids of edges whose route isn't the approved one. */
export function changedEdges({ routes, expected = {} }: LaidOutDiagram) {
  const ids = new Set([...Object.keys(expected), ...Object.keys(routes)]);
  return [...ids].filter((id) => !isSame(routes[id], expected[id]));
}

function isSame(a: Point[] | undefined, b: Point[] | undefined): boolean {
  if (!a || a.length !== b?.length) return false;
  return a.every(([x, y], i) => {
    const [otherX, otherY] = b[i] ?? [NaN, NaN];
    return (
      Math.abs(x - otherX) <= TOLERANCE && Math.abs(y - otherY) <= TOLERANCE
    );
  });
}

/** What is different, as text that names the diagram and the edge. */
export function changesOf(one: LaidOutDiagram): string[] {
  const layout = `Diagram "${one.name}" with ${one.algorithm}`;
  if (!one.expected)
    return [`${layout}: no approved layout; see .claude/rules/layout-tests.md`];
  return changedEdges(one).map((id) => `${layout}: edge "${id}" differs`);
}
