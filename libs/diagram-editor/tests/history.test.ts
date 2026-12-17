import { describe, expect, it, vi } from "vitest";
import {
  createSession,
  layOutAll,
  moveEnd,
  moveShapes,
  type Diagram,
} from "../src/index.ts";
import { edge, ROUTING, shape } from "./support.ts";

const diagram: Diagram = {
  shapes: [shape("a", [0, 0, 40, 40]), shape("b", [200, 0, 40, 40])],
  edges: [
    edge("e", "a", "b", [
      [40, 20],
      [100, 90],
      [200, 20],
    ]),
  ],
};
const moveA = (d: Diagram) =>
  moveShapes(d, { ids: ["a"], dx: 0, dy: 50 }, ROUTING);

describe("undo and redo (AC-26)", () => {
  it("restores each earlier and later layout exactly", () => {
    const session = createSession(diagram);
    const steps = [diagram];
    const edits = [
      moveA,
      (d: Diagram) => moveEnd(d, "e", "source", { side: "top", at: 0.25 }),
      (d: Diagram) => layOutAll(d, ROUTING),
    ];
    for (const edit of edits) {
      session.edit(edit);
      const { diagram: now } = session.state();
      if (now) steps.push(now);
    }
    expect(new Set(steps).size).toBe(4);
    for (const step of steps.slice(0, -1).toReversed()) {
      expect(session.state().canUndo).toBe(true);
      session.undo();
      expect(session.state().diagram).toBe(step);
    }
    expect(session.state().canUndo).toBe(false);
    for (const step of steps.slice(1)) {
      expect(session.state().canRedo).toBe(true);
      session.redo();
      expect(session.state().diagram).toBe(step);
    }
    expect(session.state().canRedo).toBe(false);
  });

  it("adds no step for an edit that changes nothing", () => {
    const session = createSession(diagram);
    session.edit((d) => d);
    expect(session.state().canUndo).toBe(false);
  });

  it("forgets the undone steps after a new edit", () => {
    const session = createSession(diagram);
    session.edit(moveA);
    session.undo();
    session.edit((d) => layOutAll(d, ROUTING));
    expect(session.state().canRedo).toBe(false);
  });

  it("does nothing at the ends of the history or without a diagram", () => {
    const session = createSession(diagram);
    session.undo();
    session.redo();
    expect(session.state().diagram).toBe(diagram);
    const empty = createSession();
    empty.edit(moveA);
    empty.undo();
    expect(empty.state()).toEqual({
      diagram: undefined,
      selection: undefined,
      canUndo: false,
      canRedo: false,
    });
  });
});

describe("a session", () => {
  it("starts a new history and selects nothing when a diagram is opened", () => {
    const session = createSession(diagram);
    session.edit(moveA);
    session.select({ kind: "edge", id: "e" });
    const other: Diagram = { shapes: [], edges: [] };
    session.open(other);
    expect(session.state()).toEqual({
      diagram: other,
      selection: undefined,
      canUndo: false,
      canRedo: false,
    });
  });

  it("selects without an undo step, and keeps the selection when undoing", () => {
    const session = createSession(diagram);
    session.edit(moveA);
    session.select({ kind: "shapes", ids: ["a"] });
    session.undo();
    expect(session.state().selection).toEqual({ kind: "shapes", ids: ["a"] });
    expect(session.state().canUndo).toBe(false);
  });

  it("tells listeners about each change until they stop listening", () => {
    const session = createSession(diagram);
    const listener = vi.fn();
    const stop = session.subscribe(listener);
    session.edit(moveA);
    session.edit((d) => d);
    session.undo();
    expect(listener).toHaveBeenCalledTimes(2);
    stop();
    session.redo();
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it("gives the same state object until something changes", () => {
    const session = createSession(diagram);
    expect(session.state()).toBe(session.state());
  });
});
