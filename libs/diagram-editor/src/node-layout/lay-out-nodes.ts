// "Layout Nodes" (spec 0007): new places for the shapes and right-angled routes, from the host's layouter.
import type { Routing } from "../edits/routes.ts";
import type { Diagram } from "../model/diagram.ts";
import { treeOf } from "../model/tree.ts";
import { blocksOf, gridsToArrange, type BlockOf } from "./blocks.ts";
import { fromGraph } from "./from-graph.ts";
import { crossingsAt, orderFromPorts, withGrids } from "./grid-order.ts";
import { toGraph } from "./to-graph.ts";
import type {
  LayoutDirection,
  NodeLayouter,
  NodeLayoutOptions,
} from "./types.ts";

/** Slightly rounded (FR-5). */
const BEND_RADIUS = 8;

export interface NodeLayoutRun {
  layouter: NodeLayouter;
  options: Omit<NodeLayoutOptions, "direction"> & {
    direction: LayoutDirection;
  };
  /** For edges between the bars of a grid that is laid out anew. */
  routing: Routing;
}

async function layOut(
  diagram: Diagram,
  blockOf: BlockOf,
  { layouter, options }: NodeLayoutRun,
): Promise<Diagram> {
  const { direction, edges } = options;
  const { graph, ends } = toGraph({ diagram, blockOf, direction });
  const placed = await layouter(graph);
  const bendRadius = edges === "rounded" ? BEND_RADIUS : undefined;
  return fromGraph({ diagram, blockOf, ends, placed, bendRadius });
}

/** The laid-out diagram; the given one doesn't change. Rejects if the layouter fails. */
export async function layOutNodes(
  diagram: Diagram,
  run: NodeLayoutRun,
): Promise<Diagram> {
  const { layouter, options, routing } = run;
  const tree = treeOf(diagram.shapes);
  const blockOf = blocksOf(tree, options);
  const grids = new Set(gridsToArrange(tree, options));
  if (grids.size === 0) return layOut(diagram, blockOf, run);

  const { direction } = options;
  const present = withGrids(diagram, grids, new Map(), routing);
  const free = { diagram: present, blockOf, direction, freeGrids: grids };
  const orders = orderFromPorts(
    diagram,
    grids,
    await layouter(toGraph(free).graph),
  );
  const [inOrder, reordered] = await Promise.all([
    layOut(present, blockOf, run),
    layOut(withGrids(diagram, grids, orders, routing), blockOf, run),
  ]);
  return crossingsAt(reordered, grids) < crossingsAt(inOrder, grids)
    ? reordered
    : inOrder;
}
