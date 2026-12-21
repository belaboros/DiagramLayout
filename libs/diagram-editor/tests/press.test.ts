import { describe, expect, it } from "vitest";
import { autoScrollStep } from "../src/view/auto-scroll.ts";
import { startGesture, type Press } from "../src/view/press.ts";

const press = (more: Partial<Press>): Press => ({
  target: { kind: "background" },
  button: 0,
  mods: { shift: false, toggle: false, alt: false },
  pans: false,
  selection: undefined,
  ...more,
});
const SHIFT = { shift: true, toggle: false, alt: false };
const CMD = { shift: false, toggle: true, alt: false };
const onA = { kind: "shape", id: "a" } as const;
const shapes = (...ids: string[]) => ({ kind: "shapes" as const, ids });

describe("what a press starts", () => {
  it.each<[string, Partial<Press>, object]>([
    ["right button: pan", { button: 2 }, { kind: "pan" }],
    ["middle button: pan", { button: 1, target: onA }, { kind: "pan" }],
    ["space or Ctrl: pan", { pans: true, target: onA }, { kind: "pan" }],
    ["another button: nothing", { button: 3 }, { kind: "none" }],
    [
      "a shape: it is selected at once and moves",
      { target: onA, selection: shapes("b") },
      {
        kind: "move",
        ids: ["a"],
        onPress: { selection: shapes("a") },
      },
    ],
    [
      "a selected shape: the whole selection moves, a click selects the shape alone",
      { target: onA, selection: shapes("a", "b") },
      {
        kind: "move",
        ids: ["a", "b"],
        click: { selection: shapes("a") },
      },
    ],
    [
      "Shift on a shape: it joins the selection",
      { target: onA, mods: SHIFT, selection: shapes("b") },
      {
        kind: "move",
        ids: ["b", "a"],
        onPress: { selection: shapes("b", "a") },
      },
    ],
    [
      "Cmd on a selected shape: a click takes it out",
      { target: onA, mods: CMD, selection: shapes("a") },
      { kind: "click", click: { selection: undefined } },
    ],
    [
      "the background: a click clears the selection",
      { selection: shapes("a") },
      { kind: "rubberband", toggles: false, click: { selection: undefined } },
    ],
    [
      "Shift on the background: a click keeps the selection",
      { selection: shapes("a"), mods: SHIFT },
      { kind: "rubberband", toggles: true },
    ],
    [
      "an edge: only a click",
      { target: { kind: "edge", id: "e" } },
      { kind: "click", click: { selection: { kind: "edge", id: "e" } } },
    ],
  ])("%s", (_, more, gesture) => {
    expect(startGesture(press(more))).toEqual(gesture);
  });
});

describe("what a right click starts, when the editor has a context menu", () => {
  it.each<[string, Partial<Press>, object]>([
    [
      "a right click on a shape: pan, or its menu",
      { button: 2, menu: true, target: onA },
      { kind: "pan", menu: onA },
    ],
    [
      "a right click on the background: pan, or the canvas menu",
      { button: 2, menu: true },
      { kind: "pan", menu: { kind: "background" } },
    ],
    [
      "a right click on a label: the menu of its edge",
      { button: 0, menu: true, target: { kind: "label", id: "e" } },
      { kind: "pan", menu: { kind: "edge", id: "e" } },
    ],
    [
      "a right click on an end handle: the menu of its edge",
      {
        button: 2,
        menu: true,
        target: { kind: "end", id: "e", end: "source" },
      },
      { kind: "pan", menu: { kind: "edge", id: "e" } },
    ],
    [
      "a right click on a frame handle: the menu of the frame",
      {
        button: 2,
        menu: true,
        target: { kind: "resize", id: "f", handle: "se" },
      },
      { kind: "pan", menu: { kind: "shape", id: "f" } },
    ],
  ])("%s", (_, more, gesture) => {
    expect(startGesture(press(more))).toEqual(gesture);
  });
});

describe("scrolling at the border of the pane", () => {
  const pane = { left: 100, top: 50, width: 800, height: 600 };
  it.each([
    [
      [500, 300],
      [0, 0],
    ],
    [
      [110, 300],
      [10, 0],
    ],
    [
      [895, 700],
      [-10, -10],
    ],
    [
      [500, 20],
      [0, 10],
    ],
  ] as const)("at %o by %o", (pointer, step) => {
    expect(autoScrollStep(pane, [...pointer])).toEqual(step);
  });
});
