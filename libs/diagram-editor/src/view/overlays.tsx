// Handles and guides over the diagram. They have the same size on the screen at every zoom.
// Adapted from OntologyTools, apps/ontology-diagram-editor/src/ui/diagram/DiagramView.tsx at 9c1f0ad (Apache 2.0).
import type { FrameHandle } from "../edits/resize-frame.ts";
import type { Box, Diagram, DiagramEdge } from "../model/diagram.ts";
import type { Selection } from "../session/session.ts";
import { CANVAS, PAINT } from "./look.ts";
import type { PressTarget } from "./press.ts";
import { selectedShapes } from "./selection.ts";
import type { Guide } from "./snap.ts";

const END_RADIUS = 5;
const HANDLE_SIZE = 8;
const GUIDE_DASH = 3;

/** Each handle with its place on the box, 0 to 1. */
const HANDLES: readonly [FrameHandle, x: number, y: number, cursor: string][] =
  [
    ["nw", 0, 0, "nwse-resize"],
    ["n", 0.5, 0, "ns-resize"],
    ["ne", 1, 0, "nesw-resize"],
    ["e", 1, 0.5, "ew-resize"],
    ["se", 1, 1, "nwse-resize"],
    ["s", 0.5, 1, "ns-resize"],
    ["sw", 0, 1, "nesw-resize"],
    ["w", 0, 0.5, "ew-resize"],
  ];

type OnPress = (target: PressTarget, event: PointerEvent) => void;

const handleAttrs = (scale: number) => ({
  "stroke-width": CANVAS.hairline / scale,
});

const HANDLE_PAINT = { fill: PAINT.handleFill, stroke: PAINT.selection };

interface EndHandlesProps {
  edge: DiagramEdge;
  scale: number;
  onPress: OnPress;
}

function EndHandles({ edge, scale, onPress }: Readonly<EndHandlesProps>) {
  return (["source", "target"] as const).map((end) => {
    const point = edge.points.at(end === "source" ? 0 : -1);
    return (
      <circle
        key={end}
        class="end-handle"
        data-end={end}
        cx={point?.[0]}
        cy={point?.[1]}
        r={END_RADIUS / scale}
        style={{ ...HANDLE_PAINT, cursor: "move" }}
        onPointerDown={(event) => {
          onPress({ kind: "end", id: edge.id, end }, event);
        }}
        {...handleAttrs(scale)}
      />
    );
  });
}

interface ResizeHandlesProps {
  shape: Box & { id: string };
  scale: number;
  onPress: OnPress;
}

function ResizeHandles(props: Readonly<ResizeHandlesProps>) {
  const { shape, scale, onPress } = props;
  const size = HANDLE_SIZE / scale;
  return HANDLES.map(([handle, x, y, cursor]) => (
    <rect
      key={handle}
      class="resize-handle"
      data-handle={handle}
      x={shape.x + shape.w * x - size / 2}
      y={shape.y + shape.h * y - size / 2}
      width={size}
      height={size}
      style={{ ...HANDLE_PAINT, cursor }}
      onPointerDown={(event) => {
        onPress({ kind: "resize", id: shape.id, handle }, event);
      }}
      {...handleAttrs(scale)}
    />
  ));
}

interface OverlaysProps {
  diagram: Diagram;
  selection: Selection;
  guides: readonly Guide[];
  scale: number;
  onPress: OnPress;
}

export function Overlays(props: Readonly<OverlaysProps>) {
  const { diagram, selection, guides, scale, onPress } = props;
  const edge =
    selection?.kind === "edge"
      ? diagram.edges.find(({ id }) => id === selection.id)
      : undefined;
  const selected = new Set(selectedShapes(selection));
  const frames = diagram.shapes.filter(
    ({ id, role }) => selected.has(id) && (role === "frame" || role === "grid"),
  );
  return (
    <>
      {edge ? <EndHandles edge={edge} scale={scale} onPress={onPress} /> : null}
      {frames.map((shape) => (
        <ResizeHandles
          key={shape.id}
          shape={shape}
          scale={scale}
          onPress={onPress}
        />
      ))}
      {guides.map((guide, i) => (
        <line
          key={i}
          class="guide"
          style={{ stroke: PAINT.guide }}
          stroke-width={CANVAS.hairline / scale}
          stroke-dasharray={String(GUIDE_DASH / scale)}
          pointer-events="none"
          {...guide}
        />
      ))}
    </>
  );
}

export function Rubberband({ box }: Readonly<{ box: Box | undefined }>) {
  if (!box) return null;
  return (
    <rect
      class="rubberband"
      x={box.x}
      y={box.y}
      width={box.w}
      height={box.h}
      fill-opacity={0.15}
      style={{ fill: PAINT.rubberband, stroke: PAINT.rubberband }}
    />
  );
}
