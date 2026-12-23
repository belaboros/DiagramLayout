// Rounded bends (spec 0007, FR-5, AC-6).
import type { Point } from "@diagram-layout/edge-layouter";
import { describe, expect, test } from "vitest";
import { toDrawio } from "../src/drawio/to-drawio.ts";
import { layOutAll } from "../src/edits/lay-out-all.ts";
import { toSvg } from "../src/svg/to-svg.ts";
import { routePath } from "../src/view/drawn.ts";
import { LOOKS } from "./looks.ts";
import { edge, edgeOf, ORTHOGONAL, ROUTING, shape } from "./support.ts";

const LONG: Point[] = [
  [40, 20],
  [40, 60],
  [140, 60],
  [140, 100],
];

const diagram = (bendRadius?: number) => ({
  shapes: [shape("a", [0, 0, 80, 20]), shape("b", [100, 100, 80, 20])],
  edges: [
    edge("e", "a", "b", LONG, {
      look: { ...LOOKS.edge, ...(bendRadius ? { bendRadius } : {}) },
    }),
  ],
});

test("a bend with long stretches is an arc of the radius", () => {
  expect(routePath(LONG, 8)).toBe(
    "M40 20 L40 52 A8 8 0 0 0 48 60 L132 60 A8 8 0 0 1 140 68 L140 100",
  );
});

test("a short stretch makes the arcs at both of its ends smaller", () => {
  const short: Point[] = [
    [0, 0],
    [0, 50],
    [10, 50],
    [10, 100],
  ];
  expect(routePath(short, 8)).toBe(
    "M0 0 L0 45 A5 5 0 0 0 5 50 L5 50 A5 5 0 0 1 10 55 L10 100",
  );
});

test("without a radius, on a straight line and at a repeated point there is no arc", () => {
  expect(routePath(LONG)).toBe("M40 20 L40 60 L140 60 L140 100");
  const straight: Point[] = [
    [0, 0],
    [0, 5],
    [0, 5],
    [0, 9],
  ];
  expect(routePath(straight, 8)).toBe("M0 0 L0 5 L0 5 L0 9");
});

test("the SVG file and the draw.io copy show the bends of the canvas", () => {
  expect(toSvg(diagram(8))).toContain(`d="${routePath(LONG, 8)}"`);
  expect(toSvg(diagram())).toContain(`d="${routePath(LONG)}"`);
  expect(toDrawio(diagram(8)).xml).toContain("rounded=1;arcSize=16;");
  const edgeCell = /<mxCell[^>]*edge="1"[^>]*>/.exec(toDrawio(diagram()).xml);
  expect(edgeCell?.[0]).toContain("rounded=0;");
});

test("a new route from Layout Edges has sharp corners again", () => {
  const laidOut = edgeOf(layOutAll(diagram(8), ROUTING), "e");
  expect(laidOut.look).toEqual(LOOKS.edge);
});

describe("Orthogonal (spec 0008, AC-8)", () => {
  const rounded = layOutAll(diagram(), ORTHOGONAL);

  test("rounds its bends on the canvas, in the SVG file and in the draw.io copy", () => {
    const { points, look } = edgeOf(rounded, "e");
    expect(points.length).toBeGreaterThan(2);
    expect(look.bendRadius).toBe(8);
    expect(routePath(points, look.bendRadius)).toContain("A8 8");
    expect(toSvg(rounded)).toContain(`d="${routePath(points, 8)}"`);
    expect(toDrawio(rounded).xml).toContain("rounded=1;arcSize=16;");
  });

  test("changes only the bends when they become sharp", () => {
    const sharp = layOutAll(rounded, { ...ORTHOGONAL, sharpBends: true });
    expect(edgeOf(sharp, "e").points).toBe(edgeOf(rounded, "e").points);
    expect(edgeOf(sharp, "e").look).toEqual(LOOKS.edge);
    expect(toSvg(sharp)).not.toMatch(/d="[^"]*A8 8/);
  });

  test("another algorithm leaves no rounded edge, also where the line stays the same", () => {
    const facing = {
      shapes: [shape("a", [0, 0, 40, 40]), shape("b", [200, 0, 40, 40])],
      edges: [edge("e", "a", "b", LONG)],
    };
    const straight = layOutAll(facing, ORTHOGONAL);
    const centred = layOutAll(straight, ROUTING);
    expect(edgeOf(centred, "e").points).toEqual(edgeOf(straight, "e").points);
    expect(edgeOf(centred, "e").look.bendRadius).toBeUndefined();
  });
});
