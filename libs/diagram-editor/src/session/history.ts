// Undo and redo (FR-25) as a list of diagrams. They are immutable, so a step shares what it didn't change.
// Adapted from OntologyTools, apps/ontology-diagram-editor/src/session/history.ts at 9c1f0ad (Apache 2.0).
import type { Diagram } from "../model/diagram.ts";

export interface History {
  past: readonly Diagram[];
  present: Diagram;
  /** The next one to redo is the last. */
  future: readonly Diagram[];
}

export const startHistory = (present: Diagram): History => ({
  past: [],
  present,
  future: [],
});

/** One edit as one step; the same history if the edit changes nothing. */
export function withStep(history: History, next: Diagram): History {
  const { past, present } = history;
  if (next === present) return history;
  return { past: [...past, present], present: next, future: [] };
}

export function undone(history: History): History {
  const { past, present, future } = history;
  const last = past.at(-1);
  if (!last) return history;
  return {
    past: past.slice(0, -1),
    present: last,
    future: [...future, present],
  };
}

export function redone(history: History): History {
  const { past, present, future } = history;
  const next = future.at(-1);
  if (!next) return history;
  return {
    past: [...past, present],
    present: next,
    future: future.slice(0, -1),
  };
}
