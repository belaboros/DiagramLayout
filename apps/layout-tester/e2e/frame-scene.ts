// A small ontology layout with edges inside a frame, across its border, attached to it and outside of it.
import type { Point } from "@diagram-layout/edge-layouter";
import { expect, type Page } from "@playwright/test";
import { box, IRI, key, layoutText } from "../tests/ontology-import/support.ts";
import { open, pointsOf, type Tester } from "./support.ts";

export const FRAME_FILE = "frame.owl.ttl.L1.json";

export const iri = (name: string) => IRI + name;
export const IDS = {
  frame: iri("F"),
  left: iri("left"),
  right: iri("right"),
  top: iri("top"),
  bottom: iri("bottom"),
  inside: key("property", "left", "inside", "right"),
  across: key("property", "right", "across", "top"),
  attached: key("property", "F", "attached", "bottom"),
  outside: key("property", "top", "outside", "bottom"),
};

export const INSIDE_ROUTE: readonly [Point, Point, Point] = [
  [160, 70],
  [240, 200],
  [320, 70],
];

export const FRAME_LAYOUT = layoutText(7, {
  frames: {
    [IDS.frame]: {
      ...box(0, 0, 500, 300),
      made: true,
      members: [IDS.left, IDS.right],
    },
  },
  nodes: {
    [IDS.left]: box(40, 40, 120, 60),
    [IDS.right]: box(320, 40, 120, 60),
    [IDS.top]: box(700, 40, 120, 60),
    [IDS.bottom]: box(700, 400, 120, 60),
  },
  edges: {
    [IDS.inside]: {
      points: INSIDE_ROUTE,
      placed: { source: { side: "right", at: 0.5 } },
    },
    [IDS.across]: {
      points: [
        [440, 55],
        [570, 200],
        [700, 70],
      ],
      label: { dx: 6, dy: -14 },
      placed: { source: { side: "right", at: 0.25 } },
    },
    [IDS.attached]: {
      points: [
        [500, 150],
        [600, 430],
        [700, 430],
      ],
    },
    [IDS.outside]: {
      points: [
        [760, 100],
        [850, 250],
        [760, 400],
      ],
      label: { dx: 20, dy: 0 },
    },
  },
});

/** Starts the tester with the layout and opens it. */
export async function openFrameScene(page: Page, tester: Tester) {
  await tester.start({ [FRAME_FILE]: FRAME_LAYOUT });
  await open(page, FRAME_FILE);
  await expect.poll(() => pointsOf(page, IDS.inside)).toEqual(INSIDE_ROUTE);
}
