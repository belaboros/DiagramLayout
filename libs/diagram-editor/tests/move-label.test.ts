import { describe, expect, it } from "vitest";
import {
  labelPosition,
  layOutAll,
  moveLabel,
  type Diagram,
} from "../src/index.ts";
import { label } from "./looks.ts";
import { edge, edgeOf, ROUTING, shape } from "./support.ts";

const diagram: Diagram = {
  shapes: [shape("a", [0, 0, 40, 40]), shape("b", [100, 0, 40, 40])],
  edges: [
    edge(
      "e",
      "a",
      "b",
      [
        [20, 40],
        [20, 100],
        [120, 100],
        [120, 40],
      ],
      {
        label: label(1, 2),
      },
    ),
    edge("bare", "a", "b", [
      [40, 20],
      [100, 20],
    ]),
  ],
};

describe("labelPosition", () => {
  it("is the middle of the route's length plus the offset", () => {
    expect(labelPosition(edgeOf(diagram, "e"))).toEqual([71, 102]);
    expect(labelPosition(edgeOf(diagram, "bare"))).toEqual([70, 20]);
  });

  it("is the point itself for a route without length", () => {
    expect(
      labelPosition({
        points: [
          [5, 6],
          [5, 6],
        ],
      }),
    ).toEqual([5, 6]);
  });
});

describe("moveLabel (AC-25)", () => {
  it("adds the distance to the offset, in whole units", () => {
    const after = moveLabel(diagram, "e", 10.4, -20.6);
    expect(edgeOf(after, "e").label).toEqual(label(11, -19));
    expect(edgeOf(after, "bare")).toBe(edgeOf(diagram, "bare"));
  });

  it("keeps the offset from the middle when the edge is laid out", () => {
    const dragged = moveLabel(diagram, "e", 10, -20);
    const after = edgeOf(layOutAll(dragged, ROUTING), "e");
    expect(after.points).toHaveLength(2);
    expect(after.label).toEqual(label(11, -18));
    const [first, last] = [after.points[0], after.points[1]];
    expect(labelPosition(after)).toEqual([
      ((first?.[0] ?? 0) + (last?.[0] ?? 0)) / 2 + 11,
      ((first?.[1] ?? 0) + (last?.[1] ?? 0)) / 2 - 18,
    ]);
  });

  it("returns the same object if there is nothing to move", () => {
    expect(moveLabel(diagram, "e", 0.3, 0)).toBe(diagram);
    expect(moveLabel(diagram, "bare", 10, 0)).toBe(diagram);
    expect(moveLabel(diagram, "unknown", 10, 0)).toBe(diagram);
  });
});
