// A minimal application that embeds the editor (AC-9): no toolbar, files or server of the tester.
import {
  createSession,
  DiagramEditor,
  type Viewport,
} from "@diagram-layout/diagram-editor";
import { render } from "preact";
import { useEffect, useState } from "preact/hooks";
import { diagram } from "./diagram.ts";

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
