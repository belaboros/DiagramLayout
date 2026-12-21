# diagram-editor

Draws a neutral diagram as an embeddable component with interactive editing.

A library (ADR-0010, ADR-0015): source code that apps and other libraries import or call. Its users may import only the entry points listed in `public` for this library in the root [components.json](../../docs/architecture/components.json), and must list `diagram-editor` in their `mayDependOn`. A library never imports from an app, and may use other libraries only if they are in its own `mayDependOn` (no cycles).

Changes here can affect every app and library that lists `diagram-editor` in its `mayDependOn`; check them all before changing a public entry point, and record breaking changes in a root ADR.

Parts of the code are adapted from the ontology diagram editor of OntologyTools (Apache 2.0, commit `9c1f0ad`); each such file names its origin. The model is described in [ADR-1001](../../docs/architecture/adr/1001-neutral-diagram-model-with-resolved-looks.md).

## Embed it

The editor is a [Preact](https://preactjs.com) component that fills its parent element. `createSession` holds the diagram, the selection and the undo history; the application keeps the viewport.

```tsx
import { createSession, DiagramEditor, fitView, type Diagram } from "@diagram-layout/diagram-editor";
import { useEffect, useState } from "preact/hooks";

const session = createSession(diagram);

function App() {
  const [state, setState] = useState(session.state());
  const [viewport, setViewport] = useState({ tx: 0, ty: 0, scale: 1 });
  useEffect(() => session.subscribe(() => setState(session.state())), []);
  return (
    <DiagramEditor
      diagram={state.diagram ?? diagram}
      routing={{ algorithm: "center-to-center" }}
      selection={state.selection}
      viewport={viewport}
      onSelect={session.select}
      onEdit={session.edit}
      onViewport={setViewport}
    />
  );
}
```

`showGrid={false}` hides the grid lines and leaves the canvas in the page's own background colour; left out, they are drawn. It only changes the drawing: shapes snap to the grid either way.

A complete page is in [e2e/page/](e2e/page/). Undo, "Fit" and the like are calls for the application's own buttons:

| Need | Call |
|------|------|
| Undo, redo | `session.undo()`, `session.redo()` |
| Show another diagram | `session.open(diagram)` |
| Lay out all edges | `session.edit((d) => layOutAll(d, routing))` |
| Fit, zoom | `fitView(diagram, paneSize)`, `zoomAt(viewport, ZOOM_FACTOR, point)` |
| Copy for draw.io | `toDrawio(diagram, selectedIds?).xml` |

Colours, dashes and fonts of a diagram go into the SVG as they are. An application that reads them from a file has to check them first; texts are always shown as plain text.

## Mouse and keys

| Action | Effect |
|--------|--------|
| Click, Shift or Cmd/Ctrl + click | Select one shape or edge; add or remove a shape |
| Drag on the canvas | Select the shapes in the rectangle |
| Drag a shape | Move the selection; it snaps to the grid and to other shapes (Alt: no snapping, Shift: one direction) |
| Drag an end of the selected edge | Move it along the outline of its shape; it snaps to the middle and quarter points (Alt: no snapping) |
| Drag a label, or a handle of a frame or grid | Move the label; resize |
| Escape | Cancel the drag, else select nothing |
| Arrow keys, with Shift | Move the selection by 1 or 10 units |
| Cmd/Ctrl + A | Select all shapes |
| Right or middle button, or Space, and drag; trackpad | Pan |
| Wheel, Cmd/Ctrl + wheel, pinch | Zoom (in Safari, a plain wheel pans) |

Tests: `npx vitest run libs/diagram-editor` and, in Chromium and WebKit, `npm run e2e -w libs/diagram-editor`.
