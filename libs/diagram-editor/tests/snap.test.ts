import { describe, expect, it } from "vitest";
import { snapMove, type SnapInput } from "../src/view/snap.ts";
import type { Box } from "../src/index.ts";

const box = (x: number, y: number, w = 40, h = 40): Box => ({ x, y, w, h });
const snap = (more: Partial<SnapInput>) =>
  snapMove({
    moving: [box(0, 0)],
    others: [],
    dx: 0,
    dy: 0,
    lockAxis: false,
    scale: 1,
    ...more,
  });

describe("snapping while shapes are dragged", () => {
  it("snaps the top left of everything that moves to the grid", () => {
    const moving = [box(3, 4), box(80, 90)];
    expect(snap({ moving, dx: 21, dy: 18 })).toEqual({
      dx: 17,
      dy: 16,
      guides: [],
    });
  });

  it("snaps to the middle of another shape rather than to the grid", () => {
    const others = [box(300, 90, 40, 54)];
    const { dx, dy, guides } = snap({ others, dx: 100, dy: 99 });
    expect([dx, dy]).toEqual([100, 97]);
    expect(guides).toEqual([{ x1: 100, y1: 117, x2: 340, y2: 117 }]);
  });

  it("snaps to the same distance between two shapes first", () => {
    const others = [box(0, 200), box(151, 200)];
    const { dx, guides } = snap({ others, dx: 72, dy: 200 });
    expect(dx).toBe(76);
    expect(guides.slice(0, 2)).toEqual([
      { x1: 40, y1: 220, x2: 76, y2: 220 },
      { x1: 116, y1: 220, x2: 151, y2: 220 },
    ]);
  });

  it("moves along the main direction only, if asked to", () => {
    const locked = snap({ lockAxis: true, dx: 48, dy: 30 });
    expect(locked).toEqual({ dx: 50, dy: 0, guides: [] });
    expect(snap({ lockAxis: true, dx: 5, dy: -31 }).dy).toBe(-30);
  });
});
