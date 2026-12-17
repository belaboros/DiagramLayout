// The selection rules of draw.io: a click selects one shape, Shift or the toggle key adds and removes. Several
// shapes can be selected, but an edge only alone.
// Adapted from OntologyTools, apps/ontology-diagram-editor/src/ui/diagram/selection.ts at 9c1f0ad (Apache 2.0).
import type { Selection } from "../session/session.ts";

/** Modifier keys; `toggle` is Cmd on a Mac and Ctrl elsewhere. */
export interface Mods {
  shift: boolean;
  toggle: boolean;
  alt: boolean;
}

type ModifierKeys = Pick<
  MouseEvent,
  "shiftKey" | "metaKey" | "ctrlKey" | "altKey"
>;

export const isMac = () => /Mac|iPhone|iPad/.test(navigator.userAgent);

export const modsOf = (event: ModifierKeys): Mods => ({
  shift: event.shiftKey,
  toggle: isMac() ? event.metaKey : event.ctrlKey,
  alt: event.altKey,
});

export const selectedShapes = (selection: Selection): readonly string[] =>
  selection?.kind === "shapes" ? selection.ids : [];

export const selectionOf = (ids: readonly string[]): Selection =>
  ids.length > 0 ? { kind: "shapes", ids } : undefined;

/** Takes the selected ones of these shapes out of the selection, and adds the others. */
export function toggled(
  selection: Selection,
  ids: readonly string[],
): Selection {
  const before = selectedShapes(selection);
  const kept = before.filter((id) => !ids.includes(id));
  return selectionOf([...kept, ...ids.filter((id) => !before.includes(id))]);
}
