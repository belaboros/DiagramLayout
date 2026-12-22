// The graph of a diagram for the layouter: blocks become nodes with ports, other frames nodes with children.
import type { Side } from "@diagram-layout/edge-layouter";
import type {
  Diagram,
  DiagramEdge,
  DiagramShape,
  Size,
} from "../model/diagram.ts";
import { treeOf, type ShapeTree } from "../model/tree.ts";
import { boxAround, union } from "../edits/boxes.ts";
import type { BlockOf } from "./blocks.ts";
import { portId, portPlace, portSide } from "./ports.ts";
import type {
  GraphEdge,
  GraphNode,
  GraphPort,
  LayoutDirection,
  NodeGraph,
} from "./types.ts";

/** An end of an edge at something inside a block. */
export interface InnerEnd {
  block: string;
  member: string;
  side: Side;
}

export interface EdgeEnds {
  source?: InnerEnd;
  target?: InnerEnd;
}

export interface GraphInput {
  diagram: Diagram;
  blockOf: BlockOf;
  direction: LayoutDirection;
  /** Grids whose bars the layouter may put in another order. */
  freeGrids?: ReadonlySet<string>;
}

export interface BuiltGraph {
  graph: NodeGraph;
  /** The ends inside blocks of every edge in the graph; the other edges move with their block. */
  ends: ReadonlyMap<string, EdgeEnds>;
}

/** Whether both ends are in the same block, or are the block. */
export function movesWithBlock(
  { source, target }: Pick<DiagramEdge, "source" | "target">,
  blockOf: BlockOf,
): boolean {
  const block = blockOf(source);
  return block !== undefined && block === blockOf(target);
}

function innerEnds(
  edge: DiagramEdge,
  { blockOf, direction }: GraphInput,
  tree: ShapeTree,
): EdgeEnds {
  const endAt = (end: "source" | "target"): InnerEnd | undefined => {
    const member = tree.shapes.get(edge[end]);
    const block = tree.shapes.get(blockOf(edge[end]) ?? "");
    if (!member || !block || block === member) return undefined;
    const side = portSide(member, block, end, { direction, tree });
    return { block: block.id, member: member.id, side };
  };
  const [source, target] = [endAt("source"), endAt("target")];
  return { ...(source && { source }), ...(target && { target }) };
}

/** The ports of each block, one for each side of a member that has edges. */
function portsOf(
  ends: Iterable<EdgeEnds>,
  tree: ShapeTree,
  free: ReadonlySet<string>,
): Map<string, Map<string, GraphPort>> {
  const ports = new Map<string, Map<string, GraphPort>>();
  for (const { source, target } of ends)
    for (const end of [source, target]) {
      const block = tree.shapes.get(end?.block ?? "");
      const member = tree.shapes.get(end?.member ?? "");
      if (!end || !block || !member) continue;
      const id = portId(member.id, end.side);
      const at = portPlace(member, block, end.side);
      const all = ports.get(block.id) ?? new Map<string, GraphPort>();
      const place = free.has(block.id) ? {} : { at };
      ports.set(block.id, all.set(id, { id, side: end.side, ...place }));
    }
  return ports;
}

/** The room around the members and the smallest size. A container keeps the margins it has. */
function roomOf(
  shape: DiagramShape,
  members: readonly DiagramShape[],
): { padding: Record<Side, number>; min: Size } {
  const inner = union(members) ?? shape;
  const outer = shape.role === "frame" ? boxAround(inner, shape.frame) : shape;
  const margin = (size: number) => Math.max(0, size);
  return {
    padding: {
      left: margin(inner.x - outer.x),
      top: margin(inner.y - outer.y),
      right: margin(outer.x + outer.w - inner.x - inner.w),
      bottom: margin(outer.y + outer.h - inner.y - inner.h),
    },
    min: { w: shape.role === "frame" ? shape.frame.minWidth : 0, h: 0 },
  };
}

export function toGraph(input: GraphInput): BuiltGraph {
  const { diagram, blockOf, direction, freeGrids = new Set() } = input;
  const tree = treeOf(diagram.shapes);
  const edges = diagram.edges.filter((edge) => !movesWithBlock(edge, blockOf));
  const ends = new Map(
    edges.map((edge) => [edge.id, innerEnds(edge, input, tree)]),
  );
  const ports = portsOf(ends.values(), tree, freeGrids);

  const nodeOf = (shape: DiagramShape): GraphNode => {
    const { id, w, h } = shape;
    const node = { id, size: { w, h } };
    const members = tree.membersOf(id);
    if (blockOf(id) !== undefined)
      return { ...node, ports: [...(ports.get(id)?.values() ?? [])] };
    if (members.length === 0) return node;
    return {
      ...node,
      children: members.map(nodeOf),
      ...roomOf(shape, members),
    };
  };
  const edgeOf = ({ id, source, target, label }: DiagramEdge): GraphEdge => {
    const inner = ends.get(id);
    const at = (end: InnerEnd | undefined, shape: string) =>
      end ? portId(end.member, end.side) : shape;
    return {
      id,
      source: at(inner?.source, source),
      target: at(inner?.target, target),
      ...(label ? { label: label.lines } : {}),
    };
  };
  const roots = diagram.shapes.filter(
    ({ id }) => tree.ancestorsOf(id).length === 0,
  );
  const graph = {
    nodes: roots.map(nodeOf),
    edges: edges.map(edgeOf),
    direction,
  };
  return { graph, ends };
}
