import { describe, expect, it } from "vitest";
import {
  moveEnd,
  moveShapes,
  type Diagram,
  type DiagramEdge,
} from "../src/index.ts";
import { edge, edgeOf, frame, pointsOf, ROUTING, shape } from "./support.ts";

const diagram: Diagram = {
  shapes: [
    frame("f", [0, 0, 400, 200]),
    shape("a", [50, 50, 100, 40], "f"),
    shape("b", [250, 50, 100, 40], "f"),
    shape("round", [0, 300, 60, 60]),
  ].map((one) =>
    one.id === "round" ? { ...one, outline: { kind: "ellipse" } } : one,
  ),
  edges: [
    edge("plain", "a", "b", [
      [150, 70],
      [250, 70],
    ]),
    edge("bent", "a", "b", [
      [150, 80],
      [200, 120],
      [250, 80],
    ]),
    edge("down", "round", "a", [
      [30, 300],
      [100, 90],
    ]),
  ],
};

describe("moveEnd (AC-24)", () => {
  it.each<[NonNullable<DiagramEdge["placed"]>["source"], number, number]>([
    [{ side: "top", at: 0.25 }, 75, 50],
    [{ side: "right", at: 0.75 }, 150, 80],
    [{ side: "bottom", at: 0.5 }, 100, 90],
    [{ side: "left", at: 0.1 }, 50, 54],
  ])("puts an end at %o", (end, x, y) => {
    if (!end) throw new Error("No end");
    const after = edgeOf(moveEnd(diagram, "plain", "source", end), "plain");
    expect(after.points).toEqual([
      [x, y],
      [250, 70],
    ]);
    expect(after.placed).toEqual({ source: end });
    expect([after.source, after.target]).toEqual(["a", "b"]);
  });

  it("keeps the bend points, also inside a frame, and a placed end at the other side", () => {
    const first = moveEnd(diagram, "bent", "source", { side: "top", at: 0.5 });
    const after = moveEnd(first, "bent", "target", { side: "top", at: 0.5 });
    expect(pointsOf(after, "bent")).toEqual([
      [100, 50],
      [200, 120],
      [300, 50],
    ]);
    expect(edgeOf(after, "bent").placed).toEqual({
      source: { side: "top", at: 0.5 },
      target: { side: "top", at: 0.5 },
    });
  });

  it("changes no other edge and no shape", () => {
    const after = moveEnd(diagram, "plain", "source", { side: "top", at: 0.5 });
    expect(after.shapes).toBe(diagram.shapes);
    expect(edgeOf(after, "bent")).toBe(edgeOf(diagram, "bent"));
  });

  it("puts the end on the drawn outline, rounded to 0.01", () => {
    const after = moveEnd(diagram, "down", "source", { side: "top", at: 0.25 });
    const [x, y] = pointsOf(after, "down")[0] ?? [0, 0];
    expect(Math.hypot(x - 30, y - 330)).toBeCloseTo(30, 1);
    expect(x * 100).toBeCloseTo(Math.round(x * 100), 6);
  });

  it("stays there when the other shape moves", () => {
    const placed = moveEnd(diagram, "down", "target", {
      side: "bottom",
      at: 0.25,
    });
    const after = moveShapes(
      placed,
      { ids: ["round"], dx: 80, dy: 0 },
      ROUTING,
    );
    expect(pointsOf(after, "down").at(-1)).toEqual([75, 90]);
  });

  it("returns the same object if nothing changes", () => {
    const end = { side: "top", at: 0.5 } as const;
    const after = moveEnd(diagram, "plain", "source", end);
    expect(moveEnd(after, "plain", "source", { ...end })).toBe(after);
    expect(moveEnd(diagram, "unknown", "source", end)).toBe(diagram);
  });

  it("does not give an edge without length", () => {
    const touching: Diagram = {
      shapes: [shape("a", [0, 0, 100, 40]), shape("b", [100, 0, 100, 40])],
      edges: [
        edge("e", "a", "b", [
          [50, 0],
          [100, 20],
        ]),
      ],
    };
    const end = { side: "right", at: 0.5 } as const;
    expect(moveEnd(touching, "e", "source", end)).toBe(touching);
  });
});
