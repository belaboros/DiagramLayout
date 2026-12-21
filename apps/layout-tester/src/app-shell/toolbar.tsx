// Adapted from OntologyTools, apps/ontology-diagram-editor/src/ui/shell/Toolbar.tsx at 9c1f0ad (Apache 2.0).
import { ZOOM_FACTOR } from "@diagram-layout/diagram-editor";
import { LayoutButton } from "./layout-button.tsx";
import type { GridChoice } from "./use-grid-choice.ts";
import type { Tester } from "./use-tester.ts";

interface ToolbarProps {
  tester: Tester;
  grid: GridChoice;
  onOpen: () => void;
}

export function Toolbar({ tester, grid, onOpen }: Readonly<ToolbarProps>) {
  const { state, view, algorithm, session } = tester;
  const isEmpty = !state.diagram;
  return (
    <header class="toolbar">
      <button type="button" onClick={onOpen}>
        Open…
      </button>
      <LayoutButton
        disabled={isEmpty}
        algorithm={algorithm}
        onLayOut={() => {
          tester.layOut(algorithm);
        }}
        onChoose={tester.layOut}
      />
      <button
        type="button"
        disabled={!state.canUndo}
        title="Undo (Cmd/Ctrl+Z)"
        onClick={session.undo}
      >
        Undo
      </button>
      <button
        type="button"
        disabled={!state.canRedo}
        title="Redo (Cmd/Ctrl+Shift+Z)"
        onClick={session.redo}
      >
        Redo
      </button>
      <button type="button" disabled={isEmpty} onClick={view.fit}>
        Fit
      </button>
      <button
        type="button"
        disabled={isEmpty}
        aria-label="Zoom out"
        onClick={() => {
          view.zoom(1 / ZOOM_FACTOR);
        }}
      >
        −
      </button>
      <button
        type="button"
        disabled={isEmpty}
        aria-label="Zoom in"
        onClick={() => {
          view.zoom(ZOOM_FACTOR);
        }}
      >
        +
      </button>
      <button
        type="button"
        aria-pressed={grid.shown}
        title="Show or hide the grid (Cmd/Ctrl+Shift+G)"
        onClick={grid.toggle}
      >
        Grid
      </button>
      <button type="button" onClick={() => void tester.copy()}>
        Copy for Draw.io
      </button>
      <span class="file-name">{tester.title}</span>
    </header>
  );
}
