// Fit, + and − (FR-26): they change only what is shown, so they are no undo steps.
import {
  fitView,
  zoomAt,
  type Diagram,
  type Viewport,
} from "@diagram-layout/diagram-editor";
import { useRef, useState } from "preact/hooks";

export function useView(diagram: Diagram | undefined) {
  const pane = useRef<HTMLElement>(null);
  const [viewport, setViewport] = useState<Viewport>({
    tx: 0,
    ty: 0,
    scale: 1,
  });
  const size = () => ({
    w: pane.current?.clientWidth ?? 0,
    h: pane.current?.clientHeight ?? 0,
  });
  const show = (shown: Diagram) => {
    setViewport(fitView(shown, size()));
  };
  return {
    /** For the element around the editor. */
    pane,
    viewport,
    setViewport,
    /** Fits a diagram that is only being opened. */
    show,
    fit: () => {
      if (diagram) show(diagram);
    },
    /** Around the middle of the pane. */
    zoom: (factor: number) => {
      const { w, h } = size();
      setViewport((now) => zoomAt(now, factor, [w / 2, h / 2]));
    },
  };
}
