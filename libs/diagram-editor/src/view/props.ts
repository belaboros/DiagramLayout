import type { Routing } from "../edits/routes.ts";
import type { Diagram } from "../model/diagram.ts";
import type { Selection } from "../session/session.ts";
import type { Viewport } from "./viewport.ts";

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
}
