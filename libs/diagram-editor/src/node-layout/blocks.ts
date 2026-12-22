// Which shapes Layout Nodes places one by one, and which move together as a block (spec 0007, FR-6 to FR-10).
import type { DiagramShape } from "../model/diagram.ts";
import type { ShapeTree } from "../model/tree.ts";
import type { NodeLayoutOptions } from "./types.ts";

export type ContentOptions = Pick<NodeLayoutOptions, "frames" | "grids">;

/** Finds the block that a shape is in, or is itself; undefined for a shape that is placed on its own. */
export type BlockOf = (id: string) => string | undefined;

/** A grid always moves as a whole: its bars have their places from its box. */
function isBlock(shape: DiagramShape | undefined, options: ContentOptions) {
  if (shape?.role === "grid") return true;
  const hasContent = shape?.role === "frame" || shape?.role === "container";
  return hasContent && options.frames === "keep";
}

export function blocksOf(tree: ShapeTree, options: ContentOptions): BlockOf {
  const blocks = new Map(
    [...tree.shapes.keys()].map((id) => {
      const outermostFirst = [id, ...tree.ancestorsOf(id)].toReversed();
      const block = outermostFirst.find((one) =>
        isBlock(tree.shapes.get(one), options),
      );
      return [id, block];
    }),
  );
  return (id) => blocks.get(id);
}

/** The grids whose content is laid out anew: not those in a frame that stays as it is. */
export function gridsToArrange(
  tree: ShapeTree,
  options: ContentOptions,
): string[] {
  if (options.grids === "keep") return [];
  const blockOf = blocksOf(tree, options);
  return [...tree.shapes.values()].flatMap(({ id, role }) =>
    role === "grid" && blockOf(id) === id ? [id] : [],
  );
}
