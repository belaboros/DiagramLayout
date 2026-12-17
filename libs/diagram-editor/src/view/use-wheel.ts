// Applies the wheel and Safari's pinch to the viewport. Neither ever edits the diagram.
// Adapted from OntologyTools, apps/ontology-diagram-editor/src/ui/diagram/use-wheel.ts at 9c1f0ad (Apache 2.0).
import type { Point } from "@diagram-layout/edge-layouter";
import type { RefObject } from "preact";
import { useEffect, useRef } from "preact/hooks";
import { pan, zoomAt, type Viewport } from "./viewport.ts";
import {
  pinchStep,
  wheelCommand,
  wheelEnv,
  type WheelGesture,
} from "./wheel.ts";

export interface WheelOptions {
  svg: RefObject<SVGSVGElement | null>;
  viewport: Viewport;
  onViewport: (viewport: Viewport) => void;
  /** Whether the space bar is held. */
  space: { readonly current: boolean };
}

/** Safari's own event for a pinch. */
interface PinchEvent extends UIEvent {
  scale: number;
  clientX: number;
  clientY: number;
}

export function useWheel(options: WheelOptions): void {
  const latest = useRef(options);
  latest.current = options;

  useEffect(() => {
    const svg = options.svg.current;
    if (!svg) return undefined;
    const cursor = (event: { clientX: number; clientY: number }): Point => {
      const { left, top } = svg.getBoundingClientRect();
      return [event.clientX - left, event.clientY - top];
    };
    const zoom = (factor: number, at: Point) => {
      const { viewport, onViewport } = latest.current;
      onViewport(zoomAt(viewport, factor, at));
    };

    const gesture: WheelGesture = {};
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const { space, viewport, onViewport } = latest.current;
      const env = wheelEnv(navigator.userAgent, space.current);
      const command = wheelCommand(event, env, gesture);
      if (command.type === "zoom") zoom(command.factor, cursor(event));
      else onViewport(pan(viewport, command.dx, command.dy));
    };

    let last = 1;
    const onPinchStart = (event: Event) => {
      event.preventDefault();
      last = 1;
    };
    const onPinch = (event: Event) => {
      event.preventDefault();
      const pinch = event as PinchEvent;
      const factor = pinchStep(last, pinch.scale);
      if (factor === undefined) return;
      last = pinch.scale;
      zoom(factor, cursor(pinch));
    };

    // Not passive, or the page would scroll and zoom too.
    const stop = new AbortController();
    const listen = { passive: false, signal: stop.signal };
    svg.addEventListener("wheel", onWheel, listen);
    svg.addEventListener("gesturestart", onPinchStart, listen);
    svg.addEventListener("gesturechange", onPinch, listen);
    return () => {
      stop.abort();
    };
  }, [options.svg]);
}
