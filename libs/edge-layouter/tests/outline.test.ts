import { describe, expect, it } from "vitest";
import {
  nearestEnd,
  pointOfEnd,
  type PlacedEnd,
  type Point,
} from "../src/index.ts";
import { distanceToOutline, OUTLINES, RECT, shapeAt } from "./support.ts";

const SIDES = ["top", "right", "bottom", "left"] as const;
const PLACES = [0, 0.1, 0.25, 0.5, 0.8, 1];

describe.each(OUTLINES)("placed ends on a %s", (_, outline) => {
  const wide = shapeAt("a", [100, 60], [160, 50], outline);
  const tall = shapeAt("b", [-30, 10], [40, 90], outline);
  const ends = SIDES.flatMap((side) =>
    PLACES.map((at): PlacedEnd => ({ side, at })),
  );

  it.each([wide, tall])("lie on the outline of $id", (shape) => {
    for (const end of ends)
      expect(distanceToOutline(pointOfEnd(end, shape), shape)).toBeLessThan(
        0.02,
      );
  });

  it.each([wide, tall])("are found again from their point on $id", (shape) => {
    for (const end of ends) {
      const point = pointOfEnd(end, shape);
      const again = pointOfEnd(nearestEnd(point, shape), shape);
      expect(Math.hypot(again[0] - point[0], again[1] - point[1])).toBeLessThan(
        0.05,
      );
    }
  });

  it("are the nearest point of the outline, from inside and outside", () => {
    const points: Point[] = [
      [100, 20],
      [300, 61],
      [101, 64],
      [25, 30],
      [170, 90],
    ];
    for (const point of points) {
      const [x, y] = pointOfEnd(nearestEnd(point, wide), wide);
      const distance = Math.hypot(x - point[0], y - point[1]);
      expect(distance).toBeCloseTo(distanceToOutline(point, wide), 1);
    }
  });

  it("keep their place when the shape moves", () => {
    const end: PlacedEnd = { side: "top", at: 0.25 };
    const [x, y] = pointOfEnd(end, wide);
    const moved = pointOfEnd(end, { ...wide, x: wide.x + 37, y: wide.y - 12 });
    expect(moved[0]).toBeCloseTo(x + 37, 6);
    expect(moved[1]).toBeCloseTo(y - 12, 6);
  });
});

describe("placed ends", () => {
  it("are measured along the side of the box", () => {
    const box = { id: "a", x: 10, y: 20, w: 200, h: 80, outline: RECT };
    expect(pointOfEnd({ side: "top", at: 0.25 }, box)).toEqual([60, 20]);
    expect(pointOfEnd({ side: "right", at: 0.5 }, box)).toEqual([210, 60]);
    expect(pointOfEnd({ side: "bottom", at: 1 }, box)).toEqual([210, 100]);
    expect(pointOfEnd({ side: "left", at: 0 }, box)).toEqual([10, 20]);
    expect(nearestEnd([60, 0], box)).toEqual({ side: "top", at: 0.25 });
  });

  it("move towards the centre of a diamond onto its outline", () => {
    const diamond = shapeAt("a", [0, 0], [100, 100], { kind: "diamond" });
    expect(pointOfEnd({ side: "top", at: 0 }, diamond)).toEqual([-25, -25]);
    expect(pointOfEnd({ side: "top", at: 0.5 }, diamond)).toEqual([0, -50]);
  });

  it("prefer top, right, bottom, left at equal distances", () => {
    const square = shapeAt("a", [0, 0], [40, 40]);
    expect(nearestEnd([0, 0], square)).toEqual({ side: "top", at: 0.5 });
  });

  it.each(OUTLINES)("work on a %s without width or height", (_, outline) => {
    const dot = shapeAt("dot", [5, 7], [0, 0], outline);
    const line = shapeAt("line", [5, 7], [0, 20], outline);
    expect(pointOfEnd({ side: "right", at: 0.3 }, dot)).toEqual([5, 7]);
    expect(pointOfEnd(nearestEnd([50, 7], dot), dot)).toEqual([5, 7]);
    expect(pointOfEnd(nearestEnd([50, 9], line), line)).toEqual([5, 9]);
  });
});
