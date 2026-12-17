import { describe, expect, it } from "vitest";
import {
  resizeFrame,
  type Diagram,
  type FrameHandle,
  type FrameSizes,
} from "../src/index.ts";
import {
  boxOf,
  edge,
  edgeOf,
  frame,
  grid,
  pointsOf,
  ROUTING,
  shape,
  type Box,
} from "./support.ts";

const resize = (
  diagram: Diagram,
  id: string,
  handle: FrameHandle,
  [dx, dy]: [number, number],
) => resizeFrame(diagram, { id, handle, dx, dy }, ROUTING);

describe("resizing a frame (AC-23)", () => {
  const diagram: Diagram = {
    shapes: [
      frame("outer", [-20, -20, 300, 240]),
      frame("f", [0, 0, 200, 150], "outer"),
      shape("a", [50, 50, 40, 40], "f"),
      shape("b", [230, 50, 40, 40], "outer"),
      shape("free", [600, 50, 40, 40]),
    ],
    edges: [
      edge("attached", "free", "f", [
        [600, 70],
        [400, 0],
        [200, 75],
      ]),
      edge("in-outer", "b", "f", [
        [230, 60],
        [215, 40],
        [200, 70],
      ]),
      edge("member", "a", "free", [
        [90, 70],
        [300, 0],
        [600, 70],
      ]),
    ],
  };

  it.each<[FrameHandle, Box]>([
    ["n", [0, -7, 200, 157]],
    ["ne", [0, -7, 205, 157]],
    ["e", [0, 0, 205, 150]],
    ["se", [0, 0, 205, 143]],
    ["s", [0, 0, 200, 143]],
    ["sw", [5, 0, 195, 143]],
    ["w", [5, 0, 195, 150]],
    ["nw", [5, -7, 195, 157]],
  ])("moves the sides of the handle %s", (handle, box) => {
    expect(boxOf(resize(diagram, "f", handle, [5.2, -7.1]), "f")).toEqual(box);
  });

  it("re-draws the edges attached to the frame, and no others", () => {
    const after = resize(diagram, "f", "e", [10, 0]);
    expect(pointsOf(after, "attached")).toHaveLength(2);
    expect(pointsOf(after, "attached").at(-1)?.[0]).toBe(210);
    expect(edgeOf(after, "member")).toBe(edgeOf(diagram, "member"));
    expect(after.shapes[2]).toBe(diagram.shapes[2]);
  });

  it("keeps the bend points of an attached edge that is inside another frame", () => {
    const points = pointsOf(resize(diagram, "f", "e", [10, 0]), "in-outer");
    expect(points).toHaveLength(3);
    expect(points[1]).toEqual([215, 40]);
    expect(points[2]?.[0]).toBe(210);
  });

  it("grows the frame around it", () => {
    const after = resize(diagram, "f", "e", [200, 0]);
    expect(boxOf(after, "outer")).toEqual([-20, -20, 430, 240]);
  });

  it("returns the same object if nothing changes", () => {
    expect(resize(diagram, "f", "e", [0, 50])).toBe(diagram);
    expect(resize(diagram, "a", "e", [50, 0])).toBe(diagram);
    expect(resize(diagram, "unknown", "e", [50, 0])).toBe(diagram);
  });
});

describe("the smallest size of a frame", () => {
  const around = (sizes: Partial<FrameSizes>, members = true): Diagram => ({
    shapes: [
      frame("f", [0, 0, 200, 150], undefined, sizes),
      ...(members ? [shape("a", [50, 50, 40, 40], "f")] : []),
    ],
    edges: [],
  });

  it.each<[string, FrameHandle, number, Partial<FrameSizes>, Box]>([
    ["its members on the right", "e", -500, {}, [0, 0, 100, 150]],
    ["its members and label below", "s", -500, {}, [0, 0, 200, 120]],
    ["its members at the top left", "nw", 500, {}, [40, 40, 160, 110]],
    ["a label on top", "n", 500, { labelSide: "top" }, [0, 20, 200, 130]],
    [
      "its label from the right",
      "e",
      -500,
      { minWidth: 120 },
      [0, 0, 120, 150],
    ],
    ["its label from the left", "w", 500, { minWidth: 180 }, [20, 0, 180, 150]],
  ])("is limited by %s", (_, handle, by, sizes, box) => {
    expect(boxOf(resize(around(sizes), "f", handle, [by, by]), "f")).toEqual(
      box,
    );
  });

  it("is the empty size without members", () => {
    const empty = around({}, false);
    expect(boxOf(resize(empty, "f", "se", [-500, -500]), "f")).toEqual([
      0, 0, 80, 50,
    ]);
    expect(boxOf(resize(empty, "f", "nw", [500, 500]), "f")).toEqual([
      120, 100, 80, 50,
    ]);
  });
});

describe("resizing a grid", () => {
  const diagram: Diagram = {
    shapes: [
      grid("g", [0, 0, 130, 100]),
      shape("hc", [48, 10, 68, 12], "g", "heading"),
      shape("hr", [10, 40, 14, 26], "g", "heading"),
      shape("c1", [48, 26, 32, 44], "g", "bar"),
      shape("c2", [84, 26, 32, 44], "g", "bar"),
      shape("r1", [28, 40, 92, 26], "g", "bar"),
      shape("free", [400, 0, 40, 40]),
    ],
    edges: [
      edge("to-bar", "free", "c2", [
        [400, 20],
        [300, 90],
        [116, 40],
      ]),
      edge("inside", "c1", "r1", [
        [60, 26],
        [60, 20],
        [20, 20],
        [28, 50],
      ]),
    ],
  };

  it("spreads the bars and headings over the new box", () => {
    const after = resize(diagram, "g", "se", [40, 20]);
    expect(boxOf(after, "g")).toEqual([0, 0, 170, 120]);
    expect(boxOf(after, "c1")).toEqual([48, 26, 52, 64]);
    expect(boxOf(after, "c2")).toEqual([104, 26, 52, 64]);
    expect(boxOf(after, "r1")).toEqual([28, 40, 132, 46]);
    expect(boxOf(after, "hc")).toEqual([48, 10, 108, 12]);
    expect(boxOf(after, "hr")).toEqual([10, 40, 14, 46]);
  });

  it("re-draws the edges at its bars, and keeps the bend points of those inside", () => {
    const after = resize(diagram, "g", "se", [40, 20]);
    expect(pointsOf(after, "to-bar")).toHaveLength(2);
    expect(pointsOf(after, "to-bar").at(-1)?.[0]).toBe(156);
    expect(pointsOf(after, "inside").slice(1, -1)).toEqual([
      [60, 20],
      [20, 20],
    ]);
  });

  it("is not made smaller than its smallest size", () => {
    expect(resize(diagram, "g", "se", [-40, -20])).toBe(diagram);
  });
});
