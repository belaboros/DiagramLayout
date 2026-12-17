import { describe, expect, it } from "vitest";
import { edgesInsideFrames, treeOf } from "../src/index.ts";
import { edge, frame, grid, shape } from "./support.ts";

const NOWHERE = [
  [0, 0],
  [9, 9],
] as const;
const line = (source: string, target: string) =>
  edge(`${source}-${target}`, source, target, [
    [...NOWHERE[0]],
    [...NOWHERE[1]],
  ]);

const shapes = [
  frame("outer", [0, 0, 500, 500]),
  frame("inner", [10, 10, 200, 200], "outer"),
  shape("a", [20, 20, 10, 10], "inner"),
  shape("b", [60, 20, 10, 10], "inner"),
  shape("c", [300, 20, 10, 10], "outer"),
  shape("free", [600, 20, 10, 10]),
  shape("box", [700, 0, 100, 100], undefined, "container"),
  shape("d", [710, 20, 10, 10], "box"),
  shape("e", [750, 20, 10, 10], "box"),
  grid("g", [0, 600, 130, 100]),
  shape("c1", [0, 0, 1, 1], "g", "bar"),
  shape("r1", [0, 0, 1, 1], "g", "bar"),
];

describe("treeOf", () => {
  const tree = treeOf(shapes);

  it("lists the shapes around one, the nearest first", () => {
    expect(tree.ancestorsOf("a")).toEqual(["inner", "outer"]);
    expect(tree.ancestorsOf("free")).toEqual([]);
  });

  it("lists everything in a shape", () => {
    expect(tree.descendantsOf("outer")).toEqual(["inner", "c", "a", "b"]);
    expect(tree.descendantsOf("a")).toEqual([]);
  });

  it("ends when shapes contain each other", () => {
    const circle = treeOf([
      shape("a", [0, 0, 1, 1], "b"),
      shape("b", [0, 0, 1, 1], "a"),
    ]);
    expect(circle.ancestorsOf("a")).toEqual(["b"]);
    expect(circle.descendantsOf("a")).toEqual(["b"]);
  });

  it("ignores a parent that is not in the diagram", () => {
    const lost = treeOf([shape("a", [0, 0, 1, 1], "gone")]);
    expect(lost.ancestorsOf("a")).toEqual([]);
  });
});

describe("edgesInsideFrames", () => {
  const inside = (source: string, target: string) =>
    edgesInsideFrames({ shapes, edges: [line(source, target)] }).size === 1;

  it.each([
    ["two members of a frame", "a", "b"],
    ["members at different depths", "a", "c"],
    ["a nested frame and a member beside it", "inner", "c"],
    ["a nested frame and its own member", "inner", "a"],
    ["two bars of a grid", "c1", "r1"],
    ["a member to itself", "a", "a"],
  ])("counts %s", (_, source, target) => {
    expect(inside(source, target)).toBe(true);
  });

  it.each([
    ["an edge across the border", "a", "free"],
    ["an edge attached to the outermost frame", "outer", "a"],
    ["two members of a container", "d", "e"],
    ["shapes outside", "free", "box"],
  ])("does not count %s", (_, source, target) => {
    expect(inside(source, target)).toBe(false);
  });
});
