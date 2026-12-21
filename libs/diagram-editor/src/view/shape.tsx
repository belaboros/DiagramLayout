// Adapted from OntologyTools, apps/ontology-diagram-editor/src/ui/diagram/shapes.tsx and GridShape.tsx at
// 9c1f0ad (Apache 2.0).
import { arrangeGrid } from "../edits/grids.ts";
import type { Box, DiagramShape } from "../model/diagram.ts";
import { crossingOf } from "../model/measures.ts";
import type { ShapeTree } from "../model/tree.ts";
import { CANVAS, PAINT, shapeAttrs } from "./look.ts";
import { OutlineShape } from "./outline.tsx";
import { TextBlock, TurnedTextBlock } from "./text.tsx";

interface ShapeViewProps {
  shape: DiagramShape;
  tree: ShapeTree;
  selected: boolean;
  onPointerDown: (event: PointerEvent) => void;
}

/** Where the text of a shape is: the name of a bar is where no other bar crosses it. */
function textBoxOf(shape: DiagramShape, tree: ShapeTree): Box {
  const grid = tree.shapes.get(shape.parent ?? "");
  if (shape.role !== "bar" || grid?.role !== "grid") return shape;
  return arrangeGrid(grid, grid.grid).names.get(shape.id) ?? shape;
}

/** A shape of any role. All of it takes presses, also if it isn't filled. */
export function ShapeView(props: Readonly<ShapeViewProps>) {
  const { shape, tree, selected, onPointerDown } = props;
  const Text = shape.turned ? TurnedTextBlock : TextBlock;
  return (
    <g
      class={`shape ${shape.role}`}
      data-id={shape.id}
      onPointerDown={onPointerDown}
    >
      <OutlineShape
        shape={shape}
        pointer-events="all"
        {...shapeAttrs(shape.look)}
      />
      <Text
        lines={shape.lines}
        box={textBoxOf(shape, tree)}
        at={shape.textAt}
      />
      {selected ? (
        <OutlineShape
          shape={shape}
          class="selection-outline"
          fill="none"
          style={{ stroke: PAINT.selection }}
          stroke-width={CANVAS.selectionWidth}
          pointer-events="none"
        />
      ) : null}
    </g>
  );
}

/** What a grid shows besides its shapes: the names of its two classes and the dots. Presses go through it. */
export function GridDetails({
  shape,
  tree,
}: Readonly<Pick<ShapeViewProps, "shape" | "tree">>) {
  if (shape.role !== "grid") return null;
  const { classNames, dots } = shape.grid;
  const places = arrangeGrid(shape, shape.grid).classNames;
  return (
    <g class="grid-details" pointer-events="none">
      {classNames ? (
        <>
          <TextBlock
            lines={[classNames.columns]}
            box={places.columns}
            at="middle"
          />
          <TurnedTextBlock
            lines={[classNames.rows]}
            box={places.rows}
            at="middle"
          />
        </>
      ) : null}
      {dots?.at.map(({ column, row }) => {
        const [across, down] = [tree.shapes.get(column), tree.shapes.get(row)];
        if (!across || !down) return null;
        const [cx, cy] = crossingOf(across, down);
        return (
          <circle
            key={`${column} ${row}`}
            class="grid-dot"
            cx={cx}
            cy={cy}
            r={dots.radius}
            {...shapeAttrs(dots.look)}
          />
        );
      })}
    </g>
  );
}
