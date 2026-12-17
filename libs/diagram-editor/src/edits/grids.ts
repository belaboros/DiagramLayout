// The places of the bars and headings of a crossing grid. They follow from the box of the grid alone.
// Adapted from OntologyTools, apps/ontology-diagram-editor/src/layout/grids.ts at 9c1f0ad (Apache 2.0).
import type { Box, GridSizes } from "../model/diagram.ts";

interface Spread {
  at: (index: number) => number;
  size: number;
  /** From the start of the first bar to the end of the last one. */
  length: number;
}

/** Equally wide bars from `from` to `to`, with a gap after each; what is left over is after the last one. */
function spread(count: number, from: number, to: number, gap: number): Spread {
  const bars = Math.max(1, count);
  const size = Math.floor((to - from) / bars) - gap;
  return {
    at: (index) => from + index * (size + gap),
    size,
    length: bars * (size + gap) - gap,
  };
}

export interface GridPlaces {
  /** The box of each bar and heading by id. */
  boxes: Map<string, Box>;
  /** The part of each bar that no other bar crosses, by id. Its name is in the middle of it. */
  names: Map<string, Box>;
  /** The strips whose middle holds the names of the two classes, if there are no headings. */
  classNames: { columns: Box; rows: Box };
}

/** Where everything in a grid with this box is. */
export function arrangeGrid(box: Box, grid: GridSizes): GridPlaces {
  const { insets, strips, names, gap, headings } = grid;
  const [left, top] = [box.x + insets.side, box.y + insets.top];
  const right = box.x + box.w - insets.side;
  const bottom = box.y + box.h - insets.bottom;
  const [barsLeft, barsTop] = [left + strips.left, top + strips.top];
  const [firstColumn, firstRow] = [barsLeft + names.w, barsTop + names.h];
  const columns = spread(grid.columns.length, firstColumn, right, gap);
  const rows = spread(grid.rows.length, firstRow, bottom, gap);

  const boxes = new Map<string, Box>();
  const nameBoxes = new Map<string, Box>();
  for (const [i, id] of grid.columns.entries()) {
    const start = { x: columns.at(i), y: barsTop, w: columns.size };
    boxes.set(id, { ...start, h: bottom - barsTop });
    nameBoxes.set(id, { ...start, h: names.h });
  }
  for (const [i, id] of grid.rows.entries()) {
    const start = { x: barsLeft, y: rows.at(i), h: rows.size };
    boxes.set(id, { ...start, w: right - barsLeft });
    nameBoxes.set(id, { ...start, w: names.w });
  }
  if (headings) {
    const { columns: above, rows: beside } = headings;
    boxes.set(above.id, {
      x: firstColumn,
      y: top,
      w: columns.length,
      h: above.thickness,
    });
    boxes.set(beside.id, {
      x: left,
      y: firstRow,
      w: beside.thickness,
      h: rows.length,
    });
  }
  const classNames = {
    columns: { x: firstColumn, y: top, w: right - firstColumn, h: strips.top },
    rows: { x: left, y: firstRow, w: strips.left, h: bottom - firstRow },
  };
  return { boxes, names: nameBoxes, classNames };
}
