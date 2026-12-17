import { expect } from "@playwright/test";
import type { Point } from "@diagram-layout/edge-layouter";
import { edge, model, vertex } from "../tests/drawio-import/support.ts";
import {
  clickAt,
  drag,
  expectNear,
  layOut,
  open,
  pointsOf,
  test,
  withAlt,
} from "./support.ts";

const diagram = model(
  [
    vertex("a", { at: [100, 100, 200, 200] }),
    vertex("b", { at: [600, 100, 200, 200] }),
    edge("e", "a b", { value: "label" }),
  ].join(""),
);

/** On each side of "a": a place 3 units beside a quarter point and a little outside, and that point. */
const PLACES: readonly (readonly [near: Point, quarter: Point])[] = [
  [
    [153, 90],
    [150, 100],
  ],
  [
    [310, 253],
    [300, 250],
  ],
  [
    [247, 310],
    [250, 300],
  ],
  [
    [90, 147],
    [100, 150],
  ],
];

test.beforeEach(async ({ page, tester }) => {
  await tester.start({ "a.drawio": diagram });
  await open(page, "a.drawio");
  await expect.poll(() => pointsOf(page, "e")).toHaveLength(2);
});

test("an end is dragged to each side and snaps to the quarter points (AC-24)", async ({
  page,
}) => {
  // Beside the label, which is in the middle.
  await clickAt(page, [350, 200]);
  await expect(page.locator(".end-handle")).toHaveCount(2);
  let end: Point = [300, 200];
  for (const [near, quarter] of PLACES) {
    await drag(page, end, near);
    const points = await pointsOf(page, "e");
    expectNear(points[0], quarter);
    expect(points.at(-1)).toEqual([600, 200]);
    end = quarter;
  }
  // Still the same shapes: the placed end moves with "a", and the other one with "b".
  await withAlt(page, () => drag(page, [200, 200], [200, 240]));
  expectNear((await pointsOf(page, "e"))[0], [100, 190]);
  await withAlt(page, () => drag(page, [700, 200], [720, 200]));
  const points = await pointsOf(page, "e");
  expectNear(points[0], [100, 190]);
  expect(points.at(-1)?.[0]).toBeGreaterThanOrEqual(620);
});

test("with Alt an end doesn't snap (AC-24)", async ({ page }) => {
  await clickAt(page, [350, 200]);
  await withAlt(page, () => drag(page, [300, 200], [153, 90]));
  const [start] = await pointsOf(page, "e");
  expectNear(start, [153, 100]);
});

test("a dragged label keeps its offset when the edge is laid out (AC-25)", async ({
  page,
}) => {
  const label = page.locator('[data-id="e"] .edge-label');
  const centre = () =>
    label.evaluate((element): Point => {
      const { x, y, width, height } = (element as SVGGElement).getBBox();
      return [x + width / 2, y + height / 2];
    });
  await expect(label).toHaveText("label");
  const before = await centre();
  await drag(page, [450, 200], [470, 160]);
  const moved = await centre();
  expectNear(moved, [before[0] + 20, before[1] - 40]);

  await clickAt(page, [350, 200]);
  await drag(page, [300, 200], [250, 300]);
  expectNear((await pointsOf(page, "e"))[0], [250, 300]);
  await layOut(page);
  expectNear((await pointsOf(page, "e"))[0], [300, 200]);
  expectNear(await centre(), moved);
});
