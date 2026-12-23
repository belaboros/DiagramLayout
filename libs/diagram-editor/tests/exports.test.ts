import { describe, expect, it } from "vitest";
import * as library from "../src/index.ts";

// The exports before spec 0003 (FR-9): a host that builds its own UI keeps every one of them.
const BEFORE_0003 = [
  "arrangeGrid",
  "labelPosition",
  "moveLabel",
  "layOutAll",
  "moveEnd",
  "moveShapes",
  "resizeFrame",
  "edgesInsideFrames",
  "treeOf",
  "createSession",
  "DiagramEditor",
  "contentBounds",
  "fitView",
  "toScreen",
  "toWorld",
  "zoomAt",
  "ZOOM_FACTOR",
  "toDrawio",
] as const;

const ADDED_IN_0003 = ["createEditor", "Editor", "mount"] as const;
const ADDED_IN_0006 = ["toSvg"] as const;
const ADDED_IN_0007 = ["createMeasurer"] as const;
const ADDED_IN_0009 = [
  "BEND_RADIUS",
  "DEFAULT_NODE_LAYOUT",
  "layOutNodes",
  "layoutDirection",
  "NODE_LAYOUT_CHOICES",
] as const;

describe("public entry point (AC-6)", () => {
  it.each(BEFORE_0003)("still exports %s", (name) => {
    expect(library[name]).toBeDefined();
  });

  it.each(ADDED_IN_0003)("exports %s", (name) => {
    expect(library[name]).toBeDefined();
  });

  it.each(ADDED_IN_0007)("exports %s (spec 0007)", (name) => {
    expect(library[name]).toBeDefined();
  });

  it.each(ADDED_IN_0009)("exports %s (spec 0009)", (name) => {
    expect(library[name]).toBeDefined();
  });

  it.each(ADDED_IN_0006)("exports %s (spec 0006)", (name) => {
    expect(library[name]).toBeDefined();
  });
});
