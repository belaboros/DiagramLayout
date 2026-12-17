import { describe, expect, it } from "vitest";
import {
  contentBounds,
  fitView,
  toScreen,
  toWorld,
  zoomAt,
  type Diagram,
} from "../src/index.ts";
import { edge, shape } from "./support.ts";

const diagram: Diagram = {
  shapes: [shape("a", [-100, 0, 40, 40]), shape("b", [2000, 900, 100, 50])],
  edges: [
    edge("e", "a", "b", [
      [-60, 20],
      [0, -150],
      [2000, 900],
    ]),
  ],
};

describe("fitting the view (AC-27)", () => {
  it("shows every shape and bend point, centred", () => {
    const pane = { w: 800, h: 600 };
    const viewport = fitView(diagram, pane);
    const { x, y, w, h } = contentBounds(diagram);
    expect([x, y, w, h]).toEqual([-100, -150, 2200, 1100]);
    const [left, top] = toScreen(viewport, [x, y]);
    const [right, bottom] = toScreen(viewport, [x + w, y + h]);
    expect(Math.min(left, top)).toBeGreaterThan(0);
    expect(right).toBeLessThan(pane.w);
    expect(bottom).toBeLessThan(pane.h);
    expect(left).toBeCloseTo(pane.w - right);
    expect(top).toBeCloseTo(pane.h - bottom);
  });

  it("doesn't enlarge a small diagram, and accepts an empty one", () => {
    const small = { shapes: [shape("a", [0, 0, 40, 40])], edges: [] };
    expect(fitView(small, { w: 800, h: 600 }).scale).toBe(1);
    const empty = { shapes: [], edges: [] };
    expect(fitView(empty, { w: 800, h: 600 })).toEqual({
      tx: 400,
      ty: 300,
      scale: 1,
    });
  });
});

describe("zooming", () => {
  it("keeps the point under the cursor in its place", () => {
    const before = { tx: 30, ty: -20, scale: 2 };
    const after = zoomAt(before, 1.5, [200, 100]);
    expect(after.scale).toBe(3);
    const [x, y] = toWorld(before, [200, 100]);
    expect(toScreen(after, [x, y])).toEqual([200, 100]);
  });

  it("stays within its limits", () => {
    const start = { tx: 0, ty: 0, scale: 1 };
    expect(zoomAt(start, 1e9, [0, 0]).scale).toBe(160);
    expect(zoomAt(start, 1e-9, [0, 0]).scale).toBeCloseTo(0.05);
  });
});
