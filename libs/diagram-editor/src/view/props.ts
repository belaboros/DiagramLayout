import type { Point } from "@diagram-layout/edge-layouter";
import type { Routing } from "../edits/routing.ts";
import type { Diagram } from "../model/diagram.ts";
import type { Selection } from "../session/session.ts";
import type { MenuTarget } from "./press.ts";
import type { Viewport } from "./viewport.ts";

/** What was right-clicked: a shape, an edge (also its label or an end) or the empty canvas. */
export type ContextMenuTarget = MenuTarget;

export interface DiagramEditorProps {
  diagram: Diagram;
  /** How edges are re-drawn while shapes move. */
  routing: Routing;
  selection: Selection;
  viewport: Viewport;
  onSelect: (selection: Selection) => void;
  /** One finished change, which is one undo step: hand it to `session.edit`. */
  onEdit: (change: (diagram: Diagram) => Diagram) => void;
  onViewport: (viewport: Viewport) => void;
  /**
   * Whether the grid lines are drawn behind the diagram; drawn when left out. Only the drawing:
   * shapes snap to the grid either way.
   */
  showGrid?: boolean;
  /**
   * A right click (Ctrl and a click on a Mac) that didn't move, at a point of the pane in pixels; the shape or edge
   * is selected first unless it already is. Left out, the right button only pans.
   */
  onContextMenu?: (target: ContextMenuTarget, at: Point) => void;
}
