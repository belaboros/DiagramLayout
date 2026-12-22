// The events an editor tells its host (FR-22, spec 0003): typed, each listener on its own.
import type { Diagram } from "../model/diagram.ts";
import type { Viewport } from "../view/viewport.ts";

/** What Export SVG saved: the text of the file and its name (spec 0006, FR-9). */
export interface SvgFile {
  text: string;
  fileName: string;
}

/** What a copy for draw.io gave: how many were copied, or why nothing was. */
export type CopyDetail =
  { shapes: number; edges: number } | { refused: "empty" | "edge-alone" };

export interface EditorEvents {
  /** After each undoable step, also on undo and redo; `saved` compares with the diagram marked as saved. */
  change: { diagram: Diagram; saved: boolean };
  selection: { ids: readonly string[] };
  view: { viewport: Viewport; grid: boolean };
  /** After a built-in or host item ran; `detail` for copy, `svg` for export-svg. */
  command: { id: string; ok: boolean; detail?: CopyDetail; svg?: SvgFile };
  /** A host action or a built-in threw. Without a listener it goes to `reportError`. */
  error: { id: string; error: unknown };
}

export type EventName = keyof EditorEvents;
export type Listener<E extends EventName> = (event: EditorEvents[E]) => void;

/** Hands an error to the page, as an uncaught one would be, without stopping the caller. */
export function report(error: unknown): void {
  if (typeof globalThis.reportError === "function")
    globalThis.reportError(error);
  else console.error(error);
}

export interface Emitter {
  on: <E extends EventName>(name: E, listener: Listener<E>) => () => void;
  emit: <E extends EventName>(name: E, event: EditorEvents[E]) => void;
  /** Whether anyone listens to this event. */
  has: (name: EventName) => boolean;
  clear: () => void;
}

export function createEmitter(): Emitter {
  const listeners = new Map<EventName, Set<(event: never) => void>>();
  return {
    on: (name, listener) => {
      const set = listeners.get(name) ?? new Set();
      listeners.set(name, set);
      set.add(listener);
      return () => {
        set.delete(listener);
      };
    },
    emit: (name, event) => {
      for (const listener of [...(listeners.get(name) ?? [])]) {
        try {
          (listener as Listener<typeof name>)(event);
        } catch (error) {
          report(error);
        }
      }
    },
    has: (name) => (listeners.get(name)?.size ?? 0) > 0,
    clear: () => {
      listeners.clear();
    },
  };
}
