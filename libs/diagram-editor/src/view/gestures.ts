// Carries out the gestures of the pointer: a drag shows the changed diagram and hands over one edit when it is
// released, so it is one undo step. Escape, or the system, cancels it.
// Adapted from OntologyTools, apps/ontology-diagram-editor/src/ui/diagram/gestures.ts at 9c1f0ad (Apache 2.0).
import type { Point } from "@diagram-layout/edge-layouter";
import type { Box, Diagram } from "../model/diagram.ts";
import { autoScrollStep, type PaneRect } from "./auto-scroll.ts";
import {
  changeOf,
  isBeyondTolerance,
  rubberbandOf,
  shapesInside,
  type Drag,
} from "./drag.ts";
import { startGesture, type Choice, type PressTarget } from "./press.ts";
import type { DiagramEditorProps } from "./props.ts";
import { modsOf, selectionOf, toggled, type Mods } from "./selection.ts";
import type { Guide } from "./snap.ts";
import { pan } from "./viewport.ts";

const AUTO_SCROLL_MS = 30;

/** What is shown only during a drag. */
export interface Feedback {
  preview?: Diagram;
  rubberband?: Box;
  guides?: readonly Guide[];
}

export interface Gestures {
  press: (target: PressTarget, event: PointerEvent, pans: boolean) => void;
  move: (event: PointerEvent) => void;
  release: (event: PointerEvent) => void;
  /** Ends the drag without a change; false if there is none. */
  cancel: () => boolean;
}

const placeOf = (event: PointerEvent): Point => [event.clientX, event.clientY];

/** Gives the editor the focus, for its keys, and returns its place in the window. */
function focusPane({ target }: PointerEvent): PaneRect {
  const svg = target instanceof Element ? target.closest("svg") : null;
  svg?.focus({ preventScroll: true });
  return (
    svg?.getBoundingClientRect() ?? { left: 0, top: 0, width: 0, height: 0 }
  );
}

function panned(drag: Drag) {
  const { startViewport, start, last } = drag;
  return pan(startViewport, last[0] - start[0], last[1] - start[1]);
}

function showDrag(
  drag: Drag,
  mods: Mods,
  props: DiagramEditorProps,
  show: (feedback: Feedback) => void,
): void {
  const { kind } = drag.gesture;
  if (kind === "pan") props.onViewport(panned(drag));
  if (kind === "rubberband") show({ rubberband: rubberbandOf(drag) });
  const { diagram, routing } = props;
  const change = changeOf(drag, { diagram, routing, mods });
  if (change) show({ preview: change.edit(diagram), guides: change.guides });
}

function finishDrag(drag: Drag, mods: Mods, props: DiagramEditorProps): void {
  const { gesture } = drag;
  const { diagram, routing, selection } = props;
  if (gesture.kind === "rubberband") {
    const ids = shapesInside(drag, diagram);
    props.onSelect(
      gesture.toggles ? toggled(selection, ids) : selectionOf(ids),
    );
  }
  const change = changeOf(drag, { diagram, routing, mods });
  if (change) props.onEdit(change.edit);
}

const clickOf = ({ gesture }: Drag): Choice | undefined =>
  "click" in gesture ? gesture.click : undefined;

/** `latest` returns the props of the editor as they are now. */
export function createGestures(
  latest: () => DiagramEditorProps,
  show: (feedback: Feedback) => void,
): Gestures {
  let drag: Drag | undefined;
  let timer: ReturnType<typeof setInterval> | undefined;

  const stopScrolling = () => {
    clearInterval(timer);
    timer = undefined;
  };
  const cancel = () => {
    const wasDragging = drag !== undefined;
    stopScrolling();
    drag = undefined;
    if (wasDragging) show({});
    return wasDragging;
  };
  /** Pans for as long as shapes are held at the border of the pane. */
  const scroll = (held: Drag, mods: Mods) => {
    stopScrolling();
    if (held.gesture.kind !== "move") return;
    const [dx, dy] = autoScrollStep(held.pane, held.last);
    if (dx === 0 && dy === 0) return;
    timer = setInterval(() => {
      held.viewport = pan(held.viewport, dx, dy);
      latest().onViewport(held.viewport);
      showDrag(held, mods, latest(), show);
    }, AUTO_SCROLL_MS);
  };

  return {
    cancel,
    press: (target, event, pans) => {
      const { selection, viewport, onSelect } = latest();
      const { button } = event;
      const mods = modsOf(event);
      const gesture = startGesture({ target, button, mods, pans, selection });
      if (gesture.kind === "none") return;
      event.stopPropagation();
      event.preventDefault();
      cancel();
      const start = placeOf(event);
      drag = {
        gesture,
        start,
        last: start,
        pane: focusPane(event),
        startViewport: viewport,
        viewport,
        moved: false,
      };
      if (gesture.kind === "move" && gesture.onPress)
        onSelect(gesture.onPress.selection);
    },
    move: (event) => {
      if (!drag) return;
      drag.last = placeOf(event);
      drag.moved ||= isBeyondTolerance(drag);
      if (!drag.moved) return;
      const mods = modsOf(event);
      showDrag(drag, mods, latest(), show);
      scroll(drag, mods);
    },
    release: (event) => {
      if (!drag) return;
      const released = drag;
      released.last = placeOf(event);
      cancel();
      const click = clickOf(released);
      const isClick = !released.moved || released.gesture.kind === "click";
      if (!isClick) finishDrag(released, modsOf(event), latest());
      else if (click) latest().onSelect(click.selection);
    },
  };
}
