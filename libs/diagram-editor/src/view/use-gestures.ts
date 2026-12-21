import { useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { createGestures, type Feedback } from "./gestures.ts";
import type { PressTarget } from "./press.ts";
import type { DiagramEditorProps } from "./props.ts";
import { isMac } from "./selection.ts";

const isTextInput = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  target.closest("input, textarea, select, [contenteditable]") !== null;

/** The gestures of one editor, with what a drag shows. They go on when the pointer leaves the editor. */
export function useGestures(props: DiagramEditorProps) {
  const [feedback, setFeedback] = useState<Feedback>({});
  const space = useRef(false);
  const latest = useRef(props);
  latest.current = props;
  const gestures = useMemo(
    () => createGestures(() => latest.current, setFeedback),
    [],
  );

  useLayoutEffect(() => {
    const stop = new AbortController();
    const listen = { signal: stop.signal };
    window.addEventListener("pointermove", gestures.move, listen);
    window.addEventListener("pointerup", gestures.release, listen);
    window.addEventListener("pointercancel", gestures.cancel, listen);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === " " && !isTextInput(event.target))
        space.current = event.type === "keydown";
      if (event.type !== "keydown" || event.key !== "Escape") return;
      // Escape during a drag only cancels it, and never reaches the keys of the editor or the page.
      if (!gestures.cancel()) return;
      event.stopPropagation();
      event.preventDefault();
    };
    const capture = { ...listen, capture: true };
    window.addEventListener("keydown", onKey, capture);
    window.addEventListener("keyup", onKey, capture);
    const onBlur = () => {
      space.current = false;
    };
    window.addEventListener("blur", onBlur, listen);
    return () => {
      stop.abort();
      gestures.cancel();
    };
  }, [gestures]);

  const press = (target: PressTarget, event: PointerEvent) => {
    // Ctrl and a click is the right button of a Mac.
    const isRightClick = isMac() && event.ctrlKey && !event.shiftKey;
    gestures.press(target, event, {
      pans: space.current,
      rightClick: isRightClick,
    });
  };
  return { feedback, space, press, interrupt: gestures.interrupt };
}
