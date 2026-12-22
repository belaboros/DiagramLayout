import { expect, type Page } from "@playwright/test";
import type { Point } from "@diagram-layout/edge-layouter";
import { edge, model, vertex } from "../tests/drawio-import/support.ts";
import { IDS, INSIDE_ROUTE, openFrameScene } from "./frame-scene.ts";
import {
  boxOf,
  centreOf,
  clickAt,
  drag,
  drawn,
  expectAimedAt,
  expectNear,
  isRightAngled,
  layOut,
  open,
  pointsOf,
  route,
  test,
  undo,
  withAlt,
} from "./support.ts";

/** From the middle of the route to the centre of the label. */
const labelOffset = (page: Page, id: string) =>
  page.locator(`.edge[data-id="${id}"]`).evaluate((edge): Point => {
    const path = edge.querySelector<SVGPathElement>(".route");
    const label = edge.querySelector<SVGGElement>(".edge-label");
    if (!path || !label) throw new Error("No label");
    const middle = path.getPointAtLength(path.getTotalLength() / 2);
    const { x, y, width, height } = label.getBBox();
    return [x + width / 2 - middle.x, y + height / 2 - middle.y];
  });

test("all edges except those inside a frame are laid out, whatever is selected (AC-18)", async ({
  page,
  tester,
}) => {
  await openFrameScene(page, tester);
  const before = await labelOffset(page, IDS.across);
  await clickAt(page, centreOf(await boxOf(page, IDS.bottom)));
  await layOut(page);

  const centre = async (id: string) => centreOf(await boxOf(page, id));
  await expect.poll(() => pointsOf(page, IDS.across)).toHaveLength(2);
  expect(await pointsOf(page, IDS.inside)).toEqual(INSIDE_ROUTE);
  const ends = {
    across: [IDS.right, IDS.top],
    attached: [IDS.frame, IDS.bottom],
    outside: [IDS.top, IDS.bottom],
  } as const;
  for (const name of ["across", "attached", "outside"] as const)
    for (const id of ends[name])
      expectAimedAt(await pointsOf(page, IDS[name]), await centre(id));
  expectNear(await labelOffset(page, IDS.across), before);

  // The placed end is automatic now: after a move the line goes through both centres again.
  await withAlt(page, () => drag(page, [760, 70], [800, 10]));
  for (const id of ends.across)
    expectAimedAt(await pointsOf(page, IDS.across), await centre(id));
  // The one inside the frame is still placed.
  await withAlt(page, () => drag(page, [380, 70], [370, 100]));
  await withAlt(page, () => drag(page, [100, 70], [100, 110]));
  expectNear((await pointsOf(page, IDS.inside))[0], [160, 110]);
});

test("an edge inside a draw.io container is laid out too (AC-19)", async ({
  page,
  tester,
}) => {
  await tester.start({
    "box.drawio": model(
      [
        vertex("box", { at: [0, 0, 500, 200], style: "swimlane;" }),
        vertex("a", { at: [20, 60, 100, 50], parent: "box" }),
        vertex("b", { at: [380, 60, 100, 50], parent: "box" }),
        edge("e", "a b", { parent: "box", bends: [[250, 180]] }),
      ].join(""),
    ),
  });
  await open(page, "box.drawio");
  await expect.poll(() => pointsOf(page, "e")).toHaveLength(3);
  await layOut(page);
  await expect
    .poll(() => pointsOf(page, "e"))
    .toEqual([
      [120, 85],
      [380, 85],
    ]);
});

const ALGORITHMS = [
  "Center-to-center",
  "Center-to-center improved",
  "Orthogonal",
];

for (const name of ALGORITHMS)
  test(`choosing "${name}" marks it and lays out in one undo step (AC-20; spec 0002, AC-1; spec 0008, AC-1)`, async ({
    page,
    tester,
  }) => {
    await openFrameScene(page, tester);
    const before = await drawn(page);
    const more = page.getByRole("button", { name: "Choose the algorithm" });
    const entries = page.getByRole("menuitemradio");
    const checked = page.getByRole("menuitemradio", { checked: true });
    await more.click();
    await expect(entries).toHaveText(ALGORITHMS);
    await expect(checked).toHaveText(["Center-to-center"]);
    await page.getByRole("menu").getByText(name, { exact: true }).click();
    await expect.poll(() => drawn(page)).not.toEqual(before);
    if (name === "Orthogonal")
      expect(isRightAngled((await route(page, IDS.across)) ?? "")).toBe(true);
    else expect(await pointsOf(page, IDS.across)).toHaveLength(2);
    expect(await pointsOf(page, IDS.inside)).toEqual(INSIDE_ROUTE);
    await more.click();
    await expect(checked).toHaveText([name]);
    await page.keyboard.press("Escape");
    await undo(page);
    await expect.poll(() => drawn(page)).toEqual(before);
    await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
  });
