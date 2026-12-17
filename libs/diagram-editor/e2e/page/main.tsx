// A minimal application that embeds the editor (AC-9): no toolbar, files or server of the tester.
import {
  createSession,
  DiagramEditor,
  type Diagram,
  type DiagramShape,
  type Viewport,
} from "@diagram-layout/diagram-editor";
import { render } from "preact";
import { useEffect, useState } from "preact/hooks";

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

const diagram: Diagram = {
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

const session = createSession(diagram);

function App() {
  const [state, setState] = useState(session.state());
  const [viewport, setViewport] = useState<Viewport>({
    tx: 0,
    ty: 0,
    scale: 1,
  });
  useEffect(
    () =>
      session.subscribe(() => {
        setState(session.state());
      }),
    [],
  );
  return (
    <>
      <button type="button" disabled={!state.canUndo} onClick={session.undo}>
        Undo
      </button>
      <main>
        <DiagramEditor
          diagram={state.diagram ?? diagram}
          routing={{ algorithm: "center-to-center" }}
          selection={state.selection}
          viewport={viewport}
          onSelect={session.select}
          onEdit={session.edit}
          onViewport={setViewport}
        />
      </main>
    </>
  );
}

const root = document.getElementById("app");
if (root) render(<App />, root);
