import type { Diagram } from "../model/diagram.ts";
import {
  redone,
  startHistory,
  undone,
  withStep,
  type History,
} from "./history.ts";

/** Shapes, or one edge; undefined if nothing is selected. */
export type Selection =
  | { kind: "shapes"; ids: readonly string[] }
  | { kind: "edge"; id: string }
  | undefined;

export interface SessionState {
  /** Undefined until a diagram is opened. */
  readonly diagram: Diagram | undefined;
  readonly selection: Selection;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
}

/** The open diagram with its selection and history, for an application that embeds the editor. */
export interface Session {
  /** The same object until something changes. */
  state: () => SessionState;
  /** Calls the listener after every change; returns a function that stops it. */
  subscribe: (listener: () => void) => () => void;
  /** Shows another diagram, with a new history and nothing selected. */
  open: (diagram: Diagram) => void;
  /** Applies an edit as one undo step. An edit that returns the same diagram adds none. */
  edit: (change: (diagram: Diagram) => Diagram) => void;
  select: (selection: Selection) => void;
  undo: () => void;
  redo: () => void;
}

const stateOf = (
  history: History | undefined,
  selection: Selection,
): SessionState => ({
  diagram: history?.present,
  selection,
  canUndo: (history?.past.length ?? 0) > 0,
  canRedo: (history?.future.length ?? 0) > 0,
});

export function createSession(diagram?: Diagram): Session {
  let history = diagram && startHistory(diagram);
  let state = stateOf(history, undefined);
  const listeners = new Set<() => void>();

  const update = (next: History | undefined, selection: Selection) => {
    if (next === history && selection === state.selection) return;
    history = next;
    state = stateOf(next, selection);
    for (const listener of listeners) listener();
  };
  const step = (change: (history: History) => History) => {
    update(history && change(history), state.selection);
  };

  return {
    state: () => state,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    open: (opened) => {
      update(startHistory(opened), undefined);
    },
    edit: (change) => {
      step((now) => withStep(now, change(now.present)));
    },
    select: (selection) => {
      update(history, selection);
    },
    undo: () => {
      step(undone);
    },
    redo: () => {
      step(redone);
    },
  };
}
