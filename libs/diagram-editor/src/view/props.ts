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
}
