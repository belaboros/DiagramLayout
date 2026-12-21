import type { Diagram, DiagramShape } from "@diagram-layout/diagram-editor";
import type { ApiClient } from "../../src/app-shell/api-client.ts";

const shape = (id: string, x: number): DiagramShape => ({
  id,
  role: "shape",
  x,
  y: 0,
  w: 100,
  h: 60,
  outline: { kind: "rect", radius: 0 },
  look: { strokeWidth: 1 },
  lines: [],
  textAt: "middle",
});

/** Two shapes, and an edge with a bend point between them. */
export const bentDiagram: Diagram = {
  shapes: [shape("a", 0), shape("b", 300)],
  edges: [
    {
      id: "a-b",
      source: "a",
      target: "b",
      points: [
        [100, 30],
        [200, 200],
        [300, 30],
      ],
      look: { stroke: "#000", strokeWidth: 1, start: "none", end: "arrow" },
    },
  ],
};

/** A server with an empty start folder; a test replaces what it needs. */
export const clientWith = (answers: Partial<ApiClient> = {}): ApiClient => ({
  session: () => Promise.resolve({ rootName: "diagrams" }),
  list: (folder) => Promise.resolve({ folder, entries: [] }),
  file: (path) => Promise.reject(new Error(`No file ${path}`)),
  ...answers,
});

/** Cmd on macOS, Ctrl elsewhere, as the editor's shortcuts take it. */
export const MOD: KeyboardEventInit = /Mac|iPhone|iPad/.test(
  navigator.userAgent,
)
  ? { metaKey: true }
  : { ctrlKey: true };
