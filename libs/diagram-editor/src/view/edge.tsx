// Adapted from OntologyTools, apps/ontology-diagram-editor/src/ui/diagram/shapes.tsx at 9c1f0ad (Apache 2.0).
import { labelPosition } from "../edits/labels.ts";
import type { DiagramEdge } from "../model/diagram.ts";
import { LABEL_BACKGROUND } from "../model/measures.ts";
import type { Marker, Markers } from "./arrowheads.ts";
import { routePath } from "./drawn.ts";
import { CANVAS, PAINT, edgeAttrs } from "./look.ts";
import { TextBlock } from "./text.tsx";

export function MarkerDefs({
  markers,
}: Readonly<{ markers: readonly Marker[] }>) {
  return (
    <defs>
      {markers.map(({ id, path, size, strokeWidth, fill, stroke }) => (
        <marker
          key={id}
          id={id}
          viewBox="0 0 10 10"
          refX="10"
          refY="5"
          markerWidth={size}
          markerHeight={size}
          markerUnits="userSpaceOnUse"
          orient="auto-start-reverse"
          overflow="visible"
        >
          <path
            d={path}
            fill={fill}
            stroke={stroke}
            stroke-width={strokeWidth}
            stroke-linejoin="round"
          />
        </marker>
      ))}
    </defs>
  );
}

interface EdgeViewProps {
  edge: DiagramEdge;
  urlOf: Markers["urlOf"];
  selected: boolean;
  onPointerDown: (event: PointerEvent) => void;
  onLabelPointerDown: (event: PointerEvent) => void;
}

export function EdgeView(props: Readonly<EdgeViewProps>) {
  const { edge, urlOf, selected, onPointerDown, onLabelPointerDown } = props;
  const { points, look, label } = edge;
  const path = routePath(points, look.bendRadius);
  const [x, y] = labelPosition(edge);
  return (
    <g class="edge" data-id={edge.id}>
      <path
        class="edge-band"
        d={path}
        fill="none"
        stroke="transparent"
        stroke-width={CANVAS.edgeBand}
        pointer-events="stroke"
        onPointerDown={onPointerDown}
      />
      <path
        class="route"
        d={path}
        pointer-events="none"
        marker-start={urlOf(look.start, look)}
        marker-end={urlOf(look.end, look)}
        {...edgeAttrs(look)}
      />
      {selected ? (
        <path
          class="selection-outline"
          d={path}
          fill="none"
          style={{ stroke: PAINT.selection }}
          stroke-width={CANVAS.selectionWidth}
          pointer-events="none"
        />
      ) : null}
      {label ? (
        <g class="edge-label" onPointerDown={onLabelPointerDown}>
          <TextBlock
            lines={label.lines}
            box={{ x, y, w: 0, h: 0 }}
            at="middle"
            halo={LABEL_BACKGROUND}
          />
        </g>
      ) : null}
    </g>
  );
}
