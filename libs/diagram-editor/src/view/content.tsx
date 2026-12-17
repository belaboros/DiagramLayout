import { Fragment } from "preact";
import { useMemo } from "preact/hooks";
import type { Diagram, DiagramShape } from "../model/diagram.ts";
import { drawingOrder } from "../model/drawing-order.ts";
import { treeOf } from "../model/tree.ts";
import type { Selection } from "../session/session.ts";
import { markersFor } from "./arrowheads.ts";
import { EdgeView, MarkerDefs } from "./edge.tsx";
import type { PressTarget } from "./press.ts";
import { selectedShapes } from "./selection.ts";
import { GridDetails, ShapeView } from "./shape.tsx";

interface ContentProps {
  diagram: Diagram;
  selection: Selection;
  /** Starts the ids of this editor. */
  prefix: string;
  onPress: (target: PressTarget, event: PointerEvent) => void;
}

/** The shapes and edges from back to front. */
export function Content(props: Readonly<ContentProps>) {
  const { diagram, selection, prefix, onPress } = props;
  const { shapes, edges } = diagram;
  const tree = useMemo(() => treeOf(shapes), [shapes]);
  const { behind, front } = useMemo(() => drawingOrder(shapes), [shapes]);
  const markers = useMemo(
    () =>
      markersFor(
        edges.map(({ look }) => look),
        prefix,
      ),
    [edges, prefix],
  );
  const selected = new Set(selectedShapes(selection));
  const draw = (shape: DiagramShape) => (
    <ShapeView
      key={shape.id}
      shape={shape}
      tree={tree}
      selected={selected.has(shape.id)}
      onPointerDown={(event) => {
        onPress({ kind: "shape", id: shape.id }, event);
      }}
    />
  );
  return (
    <>
      <MarkerDefs markers={markers.list} />
      {behind.map((group) => {
        const [first] = group;
        return first ? (
          <Fragment key={first.id}>
            {group.map(draw)}
            <GridDetails shape={first} tree={tree} />
          </Fragment>
        ) : null;
      })}
      {edges.map((edge) => (
        <EdgeView
          key={edge.id}
          edge={edge}
          urlOf={markers.urlOf}
          selected={selection?.kind === "edge" && selection.id === edge.id}
          onPointerDown={(event) => {
            onPress({ kind: "edge", id: edge.id }, event);
          }}
          onLabelPointerDown={(event) => {
            onPress({ kind: "label", id: edge.id }, event);
          }}
        />
      ))}
      {front.map(draw)}
    </>
  );
}
