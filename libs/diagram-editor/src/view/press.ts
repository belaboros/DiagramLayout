// Which gesture a press starts, in the manner of draw.io. Pure; use-gestures.ts carries it out.
// Adapted from OntologyTools, apps/ontology-diagram-editor/src/ui/diagram/gesture-start.ts at 9c1f0ad (Apache 2.0).
import type { EdgeEnd } from "../edits/move-end.ts";
import type { FrameHandle } from "../edits/resize-frame.ts";
import type { Selection } from "../session/session.ts";
import {
  selectedShapes,
  selectionOf,
  toggled,
  type Mods,
} from "./selection.ts";

/** A drag of one part of an element. */
type HandleTarget =
  | { kind: "label"; id: string }
  /** The handle at an end of the selected edge. */
  | { kind: "end"; id: string; end: EdgeEnd }
  /** A handle of a selected frame or grid. */
  | { kind: "resize"; id: string; handle: FrameHandle };

/** What a context menu is for: a shape, an edge or the empty canvas. */
export type MenuTarget =
  { kind: "shape" | "edge"; id: string } | { kind: "background" };

/** What a press in the diagram hits. */
export type PressTarget = MenuTarget | HandleTarget;

export interface Press {
  target: PressTarget;
  button: number;
  mods: Mods;
  /** A key is held that turns every drag into panning. */
  pans: boolean;
  /** A right click (or Ctrl and a click on a Mac) while the editor has a context menu. */
  menu?: boolean;
  selection: Selection;
}

/** A new selection; an object of its own, because "nothing selected" is undefined. */
export interface Choice {
  selection: Selection;
}

export type Gesture =
  | { kind: "none" }
  /** `menu` opens if the pointer doesn't move (draw.io's right button). */
  | { kind: "pan"; menu?: MenuTarget }
  | { kind: "click"; click: Choice }
  /** `click` applies if the pointer doesn't move. */
  | { kind: "rubberband"; toggles: boolean; click?: Choice }
  | {
      kind: "move";
      ids: readonly string[];
      onPress?: Choice;
      click?: Choice;
    }
  | (HandleTarget & { click?: Choice });

function onShape(id: string, { mods, selection }: Press): Gesture {
  const before = selectedShapes(selection);
  if (mods.toggle)
    return { kind: "click", click: { selection: toggled(selection, [id]) } };
  const clicked = mods.shift ? toggled(selection, [id]) : selectionOf([id]);
  if (before.includes(id))
    return { kind: "move", ids: before, click: { selection: clicked } };
  const ids = mods.shift ? [...before, id] : [id];
  return { kind: "move", ids, onPress: { selection: clicked } };
}

function onBackground({ mods }: Press): Gesture {
  if (mods.shift || mods.toggle) return { kind: "rubberband", toggles: true };
  const click = { selection: undefined };
  return { kind: "rubberband", toggles: false, click };
}

const edgeOf = ({ id }: { id: string }): Selection => ({ kind: "edge", id });

/** A label or an end belongs to its edge, a handle to its frame. */
function menuTargetOf(target: PressTarget): MenuTarget {
  if (target.kind === "label" || target.kind === "end")
    return { kind: "edge", id: target.id };
  if (target.kind === "resize") return { kind: "shape", id: target.id };
  return target;
}

export function startGesture(press: Press): Gesture {
  const { target, button } = press;
  if (press.menu) return { kind: "pan", menu: menuTargetOf(target) };
  if (press.pans || button === 1 || button === 2) return { kind: "pan" };
  if (button !== 0) return { kind: "none" };
  switch (target.kind) {
    case "shape":
      return onShape(target.id, press);
    case "background":
      return onBackground(press);
    case "edge":
      return { kind: "click", click: { selection: edgeOf(target) } };
    case "label":
      return { ...target, click: { selection: edgeOf(target) } };
    default:
      return target;
  }
}
