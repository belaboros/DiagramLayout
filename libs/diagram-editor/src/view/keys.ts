// The keys of the editor while it has the focus. Undo, copy and the like are left to the application.
// Adapted from OntologyTools, apps/ontology-diagram-editor/src/ui/diagram/keys.ts at 9c1f0ad (Apache 2.0).
import { moveShapes } from "../edits/move-shapes.ts";
import { CANVAS } from "./look.ts";
import type { DiagramEditorProps } from "./props.ts";
import { modsOf, selectedShapes, selectionOf } from "./selection.ts";

const ARROWS: ReadonlyMap<string, readonly [dx: number, dy: number]> = new Map([
  ["ArrowLeft", [-1, 0]],
  ["ArrowRight", [1, 0]],
  ["ArrowUp", [0, -1]],
  ["ArrowDown", [0, 1]],
]);

/** An arrow key moves the selected shapes by one unit, with Shift by a step of the grid. */
function nudge(event: KeyboardEvent, props: DiagramEditorProps): boolean {
  const arrow = ARROWS.get(event.key);
  const { toggle, alt, shift } = modsOf(event);
  const ids = selectedShapes(props.selection);
  if (!arrow || toggle || alt || ids.length === 0) return false;
  const step = shift ? CANVAS.gridStep : 1;
  const move = { ids, dx: arrow[0] * step, dy: arrow[1] * step };
  props.onEdit((diagram) => moveShapes(diagram, move, props.routing));
  return true;
}

function command(event: KeyboardEvent, props: DiagramEditorProps): boolean {
  if (event.key === "Escape") {
    props.onSelect(undefined);
    return true;
  }
  if (modsOf(event).toggle && event.key.toLowerCase() === "a") {
    props.onSelect(selectionOf(props.diagram.shapes.map(({ id }) => id)));
    return true;
  }
  // Space only turns a drag into panning; the page must not scroll.
  return event.key === " " || nudge(event, props);
}

export function onKeyDown(
  event: KeyboardEvent,
  props: DiagramEditorProps,
): void {
  if (command(event, props)) event.preventDefault();
}
