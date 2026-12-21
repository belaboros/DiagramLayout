// The diagram as SVG on an unbounded canvas. It keeps no state of the application: the diagram, the selection
// and the viewport come in, and every change goes out through a callback.
// Adapted from OntologyTools, apps/ontology-diagram-editor/src/ui/diagram/DiagramView.tsx at 9c1f0ad (Apache 2.0).
import { useRef, useState } from "preact/hooks";
import { CanvasGrid, transformOf } from "./canvas-grid.tsx";
import { Content } from "./content.tsx";
import { onKeyDown } from "./keys.ts";
import { Overlays, Rubberband } from "./overlays.tsx";
import type { DiagramEditorProps } from "./props.ts";
import { useGestures } from "./use-gestures.ts";
import { useWheel } from "./use-wheel.ts";

let editors = 0;
/** Starts every id in the SVG: ids are shared by the whole page, and it may show several editors. */
const newPrefix = () => {
  editors += 1;
  return `diagram-editor-${String(editors)}`;
};

export function DiagramEditor(props: Readonly<DiagramEditorProps>) {
  const { selection, viewport, onViewport, showGrid = true } = props;
  const [prefix] = useState(newPrefix);
  const svg = useRef<SVGSVGElement>(null);
  const { feedback, space, press, interrupt } = useGestures(props);
  useWheel({ svg, viewport, onViewport, space });
  const diagram = feedback.preview ?? props.diagram;
  return (
    <svg
      ref={svg}
      class="diagram-editor"
      xmlns="http://www.w3.org/2000/svg"
      width="100%"
      height="100%"
      tabindex={0}
      style={{ touchAction: "none", userSelect: "none" }}
      onKeyDown={(event) => {
        onKeyDown(event, props);
      }}
      onContextMenu={(event) => {
        event.preventDefault();
        // During a drag, as Escape; a right click opens the editor's own menu when it is released.
        interrupt();
      }}
    >
      {showGrid ? (
        <CanvasGrid id={`${prefix}-grid`} viewport={viewport} />
      ) : null}
      <rect
        class="background"
        width="100%"
        height="100%"
        fill={showGrid ? `url(#${prefix}-grid)` : "none"}
        pointer-events={showGrid ? undefined : "all"}
        onPointerDown={(event) => {
          press({ kind: "background" }, event);
        }}
      />
      <g class="viewport" transform={transformOf(viewport)}>
        <Content
          diagram={diagram}
          selection={selection}
          prefix={prefix}
          onPress={press}
        />
        <Overlays
          diagram={diagram}
          selection={selection}
          guides={feedback.guides ?? []}
          scale={viewport.scale}
          onPress={press}
        />
      </g>
      <Rubberband box={feedback.rubberband} />
    </svg>
  );
}
