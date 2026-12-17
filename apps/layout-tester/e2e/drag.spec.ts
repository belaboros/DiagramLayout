// Shapes, frames and their edges during a drag, before the drop (AC-21 to AC-23).
import { expect, type Page } from "@playwright/test";
import { edge, model, vertex } from "../tests/drawio-import/support.ts";
import { box, key, layoutText } from "../tests/ontology-import/support.ts";
import { IDS, INSIDE_ROUTE, iri, openFrameScene } from "./frame-scene.ts";
import {
  boxOf,
  centreOf,
  clickAt,
  drag,
  drawn,
  expectAimedAt,
  expectNear,
  expectOnBorder,
  hold,
  open,
  pointsOf,
  test,
  undo,
  withAlt,
} from "./support.ts";

const undoButton = (page: Page) => page.getByRole("button", { name: "Undo" });

test("the edges of a dragged shape follow before the drop (AC-21)", async ({
  page,
  tester,
}) => {
  await tester.start({
    "a.drawio": model(
      [
        vertex("a", { at: [100, 100, 100, 60] }),
        vertex("b", { at: [500, 100, 100, 60] }),
        vertex("c", { at: [100, 400, 100, 60] }),
        vertex("d", { at: [500, 400, 100, 60] }),
        edge("bent", "a b", { bends: [[350, 20]] }),
        edge("placed", "a c", { style: "exitX=0.25;exitY=1;" }),
        edge("plain", "d a"),
        edge("other", "c d", { bends: [[350, 500]] }),
      ].join(""),
    ),
  });
  await open(page, "a.drawio");
  await expect.poll(() => pointsOf(page, "bent")).toHaveLength(3);
  const other = await pointsOf(page, "other");

  const check = async () => {
    const a = await boxOf(page, "a");
    expectNear([a.x, a.y], [137, 161]);
    const centre = async (id: string) => centreOf(await boxOf(page, id));
    for (const [id, target] of [
      ["bent", "b"],
      ["plain", "d"],
    ] as const) {
      const points = await pointsOf(page, id);
      expectAimedAt(points, centreOf(a));
      expectAimedAt(points, await centre(target));
    }
    const placed = await pointsOf(page, "placed");
    expectNear(placed[0], [a.x + 25, a.y + 60]);
    expectAimedAt(placed, await centre("c"));
    expect(await pointsOf(page, "other")).toEqual(other);
  };
  await withAlt(page, async () => {
    await hold(page, [150, 130], [187, 191]);
    await expect.poll(() => pointsOf(page, "bent")).toHaveLength(2);
    await check();
    await expect(undoButton(page)).toBeDisabled();
    await page.mouse.up();
  });
  await expect(undoButton(page)).toBeEnabled();
  await check();
});

test("an edge inside a frame keeps its bend points (AC-22)", async ({
  page,
  tester,
}) => {
  await openFrameScene(page, tester);
  await withAlt(page, async () => {
    await hold(page, [100, 70], [110, 170]);
    await expect.poll(async () => (await boxOf(page, IDS.left)).y).toBe(140);
    const points = await pointsOf(page, IDS.inside);
    expect(points).toHaveLength(3);
    expect(points[1]).toEqual(INSIDE_ROUTE[1]);
    expectOnBorder(points[0], await boxOf(page, IDS.left));
    expectOnBorder(points[2], await boxOf(page, IDS.right));
    await page.mouse.up();
  });
  await undo(page);

  await clickAt(page, [100, 70]);
  await page.keyboard.down("Shift");
  await clickAt(page, [380, 70]);
  await page.keyboard.up("Shift");
  await withAlt(page, () => drag(page, [380, 70], [390, 95]));
  const moved = INSIDE_ROUTE.map(([x, y]) => [x + 10, y + 25]);
  await expect.poll(() => pointsOf(page, IDS.inside)).toEqual(moved);
});

test("parallel edges inside a frame are straight again after an overlap (AC-22)", async ({
  page,
  tester,
}) => {
  const frame = iri("F");
  const [left, right] = [iri("left"), iri("right")];
  const ids = ["one", "two"].map((name) =>
    key("property", "left", name, "right"),
  );
  const line = [
    [160, 70],
    [520, 70],
  ];
  await tester.start({
    "parallel.owl.ttl.L1.json": layoutText(7, {
      frames: {
        [frame]: { ...box(0, 0, 700, 300), made: true, members: [left, right] },
      },
      nodes: {
        [left]: box(40, 40, 120, 60),
        [right]: box(520, 40, 120, 60),
      },
      edges: Object.fromEntries(ids.map((id) => [id, { points: line }])),
    }),
  });
  await open(page, "parallel.owl.ttl.L1.json");
  const routes = () => Promise.all(ids.map((id) => pointsOf(page, id)));
  await expect.poll(routes).toEqual([line, line]);

  await withAlt(page, () => drag(page, [60, 50], [500, 50]));
  await expect
    .poll(async () => (await routes()).map((points) => points.length))
    .toEqual([4, 4]);
  await withAlt(page, () => drag(page, [490, 50], [80, 50]));
  await expect.poll(async () => (await boxOf(page, left)).x).toBe(70);
  const sideBySide = [64, 76].map((y) => [
    [190, y],
    [520, y],
  ]);
  await expect.poll(routes).toEqual(sideBySide);
});

test("a frame moves with everything in it, and can be resized (AC-23)", async ({
  page,
  tester,
}) => {
  await openFrameScene(page, tester);
  await withAlt(page, () => drag(page, [60, 250], [40, 280]));
  const moved = INSIDE_ROUTE.map(([x, y]) => [x - 20, y + 30]);
  await expect.poll(() => pointsOf(page, IDS.inside)).toEqual(moved);
  expect(await boxOf(page, IDS.left)).toMatchObject({ x: 20, y: 70 });
  const right = await boxOf(page, IDS.right);
  expect(right).toMatchObject({ x: 300, y: 70 });
  const across = await pointsOf(page, IDS.across);
  expectNear(across[0], [right.x + right.w, right.y + right.h / 4]);
  expectAimedAt(across, centreOf(await boxOf(page, IDS.top)));
  expect(await pointsOf(page, IDS.outside)).toHaveLength(3);

  // A click selects the frame, and then it has handles.
  await clickAt(page, [60, 300]);
  await expect(page.locator(".resize-handle")).toHaveCount(8);
  await hold(page, [480, 180], [620, 180]);
  await expect.poll(async () => (await boxOf(page, IDS.frame)).w).toBe(640);
  const attached = await pointsOf(page, IDS.attached);
  expect(attached).toHaveLength(2);
  expectOnBorder(attached[0], await boxOf(page, IDS.frame));
  await page.mouse.up();
});

test("a frame grows around a dragged member, in the same undo step (AC-23)", async ({
  page,
  tester,
}) => {
  await openFrameScene(page, tester);
  const before = await drawn(page);
  await withAlt(page, () => drag(page, [100, 70], [20, 20]));
  const member = await boxOf(page, IDS.left);
  const frame = await boxOf(page, IDS.frame);
  expect(member).toMatchObject({ x: -40, y: -10 });
  expect(frame.x).toBeLessThan(member.x);
  expect(frame.y).toBeLessThan(member.y);
  expect([frame.x + frame.w, frame.y + frame.h]).toEqual([500, 300]);
  await undo(page);
  await expect.poll(() => drawn(page)).toEqual(before);
  await expect(undoButton(page)).toBeDisabled();
});

test("a draw.io container keeps its size (AC-23)", async ({ page, tester }) => {
  await tester.start({
    "box.drawio": model(
      vertex("box", { at: [100, 100, 300, 200], style: "swimlane;" }) +
        vertex("a", { at: [20, 60, 100, 50], parent: "box" }),
    ),
  });
  await open(page, "box.drawio");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await withAlt(page, () => drag(page, [170, 185], [100, 185]));
  expect((await boxOf(page, "a")).x).toBe(50);
  const container = { x: 100, y: 100, w: 300, h: 200 };
  expect(await boxOf(page, "box")).toEqual(container);
  await withAlt(page, () => drag(page, [300, 250], [310, 270]));
  expect(await boxOf(page, "box")).toMatchObject({ x: 110, y: 120 });
  expect(await boxOf(page, "a")).toMatchObject({ x: 60, y: 180 });
});
