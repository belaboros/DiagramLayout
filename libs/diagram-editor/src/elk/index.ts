// Layout Nodes with ELK's layered algorithm (ADR-1013): `@diagram-layout/diagram-editor/elk`. elkjs is loaded when
// the first layout runs.
import type { Point, Side } from "@diagram-layout/edge-layouter";
import type { ElkExtendedEdge, ElkNode, ElkPort } from "elkjs/lib/elk-api.js";
import type { Box, TextLine } from "../model/diagram.ts";
import type {
  GraphEdge,
  GraphNode,
  GraphPort,
  LayoutDirection,
  NodeGraph,
  NodeLayouter,
  PlacedEdge,
  PlacedGraph,
} from "../node-layout/types.ts";
import { createMeasurer, type TextMeasurer } from "../view/measure-text.ts";

const DIRECTIONS: Readonly<Record<LayoutDirection, string>> = {
  down: "DOWN",
  right: "RIGHT",
  up: "UP",
  left: "LEFT",
};

const SIDES: Readonly<Record<Side, string>> = {
  top: "NORTH",
  right: "EAST",
  bottom: "SOUTH",
  left: "WEST",
};

/** The spacing of the prototype that the idea names (spec 0007 "Defaults from the prototype"). */
const OPTIONS = {
  "elk.algorithm": "layered",
  "elk.edgeRouting": "ORTHOGONAL",
  "elk.hierarchyHandling": "INCLUDE_CHILDREN",
  "elk.json.shapeCoords": "ROOT",
  "elk.json.edgeCoords": "ROOT",
};

/** ELK reads the spacing of a frame's content from the frame. */
const SPACING = {
  "elk.spacing.nodeNode": "28",
  "elk.spacing.edgeLabel": "11",
  "elk.spacing.edgeEdge": "16",
  "elk.spacing.edgeNode": "18",
  "elk.layered.spacing.nodeNodeBetweenLayers": "46",
  "elk.layered.spacing.edgeEdgeBetweenLayers": "16",
  "elk.layered.spacing.edgeNodeBetweenLayers": "18",
};

const LINE_HEIGHT = 1.2;
const LABEL_MARGIN = { x: 10, y: 3 };

function toPort({ id, side, at }: GraphPort): ElkPort {
  const place = at ? { x: at[0], y: at[1] } : {};
  const layoutOptions = { "elk.port.side": SIDES[side] };
  return { id, width: 0, height: 0, ...place, layoutOptions };
}

function toNode(node: GraphNode): ElkNode {
  const { id, size, ports = [], children, padding, min } = node;
  if (children) {
    const pad = Object.entries(padding ?? {})
      .map(([side, width]) => `${side}=${String(width)}`)
      .join(",");
    return {
      id,
      children: children.map(toNode),
      layoutOptions: {
        ...SPACING,
        "elk.padding": `[${pad}]`,
        "elk.nodeSize.constraints": "MINIMUM_SIZE",
        "elk.nodeSize.minimum": `(${String(min?.w ?? 0)}, ${String(min?.h ?? 0)})`,
      },
    };
  }
  const box = { id, width: size.w, height: size.h };
  if (ports.length === 0) return box;
  const isFixed = ports.every(({ at }) => at !== undefined);
  return {
    ...box,
    ports: ports.map(toPort),
    layoutOptions: {
      "elk.portConstraints": isFixed ? "FIXED_POS" : "FIXED_SIDE",
    },
  };
}

function toLabel(lines: readonly TextLine[], measure: TextMeasurer) {
  const widths = lines.map(({ text, font }) => measure(text, font));
  const height = lines.reduce((sum, { font }) => sum + font.size, 0);
  return {
    text: lines.map(({ text }) => text).join("\n"),
    width: Math.ceil(Math.max(0, ...widths)) + LABEL_MARGIN.x,
    height: Math.ceil(height * LINE_HEIGHT) + LABEL_MARGIN.y,
  };
}

const toEdge = (
  { id, source, target, label }: GraphEdge,
  measure: TextMeasurer,
): ElkExtendedEdge => ({
  id,
  sources: [source],
  targets: [target],
  labels: label ? [toLabel(label, measure)] : [],
});

const toElk = (graph: NodeGraph, measure: TextMeasurer): ElkNode => ({
  // No shape has a line break in its id.
  id: "\nroot",
  layoutOptions: {
    ...OPTIONS,
    ...SPACING,
    "elk.direction": DIRECTIONS[graph.direction],
  },
  children: graph.nodes.map(toNode),
  edges: graph.edges.map((edge) => toEdge(edge, measure)),
});

const boxOf = ({ x = 0, y = 0, width = 0, height = 0 }: ElkNode): Box => ({
  x,
  y,
  w: width,
  h: height,
});

function placedEdge({ sections = [], labels = [] }: ElkExtendedEdge) {
  const points = sections.flatMap(({ startPoint, bendPoints = [], endPoint }) =>
    [startPoint, ...bendPoints, endPoint].map(({ x, y }): Point => [x, y]),
  );
  const [label] = labels;
  if (!label) return { points };
  const { x, y, w, h } = boxOf({ ...label, id: "" });
  const centre: Point = [x + w / 2, y + h / 2];
  return { points, label: centre };
}

function fromElk(root: ElkNode): PlacedGraph {
  const nodes = new Map<string, Box>();
  const ports = new Map<string, Point>();
  const edges = new Map<string, PlacedEdge>();
  const collect = (node: ElkNode) => {
    for (const edge of node.edges ?? []) edges.set(edge.id, placedEdge(edge));
    for (const { id, x = 0, y = 0 } of node.ports ?? []) ports.set(id, [x, y]);
    for (const child of node.children ?? []) {
      nodes.set(child.id, boxOf(child));
      collect(child);
    }
  };
  collect(root);
  return { nodes, ports, edges };
}

/** The part of an ELK that is used. */
interface Engine {
  layout: (graph: ElkNode) => Promise<ElkNode>;
}

export interface ElkLayouterOptions {
  /** For hosts that measure texts in their own way. */
  measure?: TextMeasurer;
  /** For hosts that have an ELK already, for example one in a Web Worker; left out, elkjs is loaded. */
  elk?: Engine;
}

/** For the editor's option `nodeLayouter`, and for `layOutNodes`. */
export function elkLayouter(options: ElkLayouterOptions = {}): NodeLayouter {
  let loaded: Promise<Engine> | undefined;
  const load = async (): Promise<Engine> => {
    if (options.elk) return options.elk;
    // A CommonJS module: its exports are the default export.
    const { default: elkjs } = await import("elkjs/lib/elk.bundled.js");
    return new elkjs.default();
  };
  let measure = options.measure;
  return async (graph) => {
    // A failed download is tried again the next time.
    loaded ??= load().catch((error: unknown) => {
      loaded = undefined;
      throw error;
    });
    const elk = await loaded;
    measure ??= createMeasurer();
    return fromElk(await elk.layout(toElk(graph, measure)));
  };
}
