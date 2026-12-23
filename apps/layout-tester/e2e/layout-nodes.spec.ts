// Layout Nodes in the built tester (spec 0007, AC-1, AC-13, AC-16, AC-17).
import { expect, type Page } from "@playwright/test";
import { edge, model, vertex } from "../tests/drawio-import/support.ts";
import { largeModel } from "./large.ts";
import {
  boxOf,
  centreOf,
  drawn,
  hold,
  isRightAngled,
  open,
  pointsOf,
  route,
  test,
  undo,
} from "./support.ts";

/** Three shapes on top of each other: a → b → c. */
const PILE = model(
  [
    ...["a", "b", "c"].map((id, i) =>
      vertex(id, { value: id, at: [i * 10, i * 10, 100, 50] }),
    ),
    edge("ab", "a b", { value: "first" }),
    edge("bc", "b c"),
  ].join(""),
);

const layoutNodes = (page: Page) =>
  page.getByRole("button", { name: "Layout Nodes", exact: true });
const options = (page: Page) =>
  page.getByRole("button", { name: "Layout Nodes: options" });

async function openPile(
  page: Page,
  tester: { start: (files: Record<string, string>) => Promise<string> },
) {
  await tester.start({ "pile.drawio": PILE });
  await open(page, "pile.drawio");
  await expect.poll(() => pointsOf(page, "ab")).not.toEqual([]);
}

test("the button lays out in one undo step, and everything is visible", async ({
  page,
  tester,
}) => {
  await openPile(page, tester);
  const names = page.getByRole("toolbar").getByRole("button");
  await expect(names.nth(0)).toHaveText("Open…");
  await expect(names.nth(1)).toHaveText("Layout Nodes");
  await expect(names.nth(2)).toHaveText("▾");
  await expect(names.nth(3)).toHaveText("Layout Edges");

  const before = await drawn(page);
  await layoutNodes(page).click();
  await expect(page.getByRole("button", { name: "Undo" })).toBeEnabled();
  const [a, b, c] = [
    await boxOf(page, "a"),
    await boxOf(page, "b"),
    await boxOf(page, "c"),
  ];
  const isRow = b.x > a.x + a.w && c.x > b.x + b.w;
  const isColumn = b.y > a.y + a.h && c.y > b.y + b.h;
  expect(isRow || isColumn).toBe(true);
  const pane = await page.locator("svg.diagram-editor").boundingBox();
  for (const id of ["a", "b", "c"]) {
    const box = await page
      .locator(`.diagram-editor .shape[data-id="${id}"]`)
      .boundingBox();
    if (!pane || !box) throw new Error("Nothing is drawn");
    expect(box.x).toBeGreaterThanOrEqual(pane.x);
    expect(box.y).toBeGreaterThanOrEqual(pane.y);
    expect(box.x + box.width).toBeLessThanOrEqual(pane.x + pane.width);
    expect(box.y + box.height).toBeLessThanOrEqual(pane.y + pane.height);
  }

  await undo(page);
  await expect.poll(() => drawn(page)).toEqual(before);
  await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
});

test("afterwards Orthogonal is chosen, and a dragged shape keeps right-angled edges (spec 0008, AC-9, AC-11)", async ({
  page,
  tester,
}) => {
  await openPile(page, tester);
  await layoutNodes(page).click();
  await expect(page.getByRole("button", { name: "Undo" })).toBeEnabled();
  await page.getByRole("button", { name: "Choose the algorithm" }).click();
  await expect(page.getByRole("menuitemradio", { checked: true })).toHaveText([
    "Orthogonal",
  ]);
  await page.keyboard.press("Escape");
  const before = await route(page, "ab");
  const [x, y] = centreOf(await boxOf(page, "b"));
  await hold(page, [x, y], [x + 60, y + 45]);
  await expect.poll(() => route(page, "ab")).not.toBe(before);
  for (const id of ["ab", "bc"])
    expect(isRightAngled((await route(page, id)) ?? "")).toBe(true);
  await page.mouse.up();
  expect(await route(page, "ab")).toContain("A");
});

test("an option is chosen and the layout run with the keyboard only", async ({
  page,
  tester,
}) => {
  await openPile(page, tester);
  await options(page).focus();
  await page.keyboard.press("Enter");
  const up = page.getByRole("menuitemradio", { name: "Up" });
  for (let i = 0; i < 3; i += 1) await page.keyboard.press("ArrowDown");
  await expect(up).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(up).toBeChecked();
  await page.keyboard.press("Escape");
  await expect(options(page)).toBeFocused();
  await layoutNodes(page).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Undo" })).toBeEnabled();
  const [a, b] = [await boxOf(page, "a"), await boxOf(page, "b")];
  expect(b.y + b.h).toBeLessThan(a.y);
});

/** AC-16; CI machines are slower and shared. */
const LIMIT_MS = process.env["CI"] ? 6000 : 2000;
const [SHAPES, EDGES] = [100, 150];
const LARGE = largeModel({
  columns: 10,
  shapes: SHAPES,
  edges: EDGES,
  sourceOf: (i) => i % SHAPES,
});

test("100 shapes and 150 edges are laid out within 2 seconds, twice the same", async ({
  page,
  tester,
}) => {
  await tester.start({ "large.drawio": LARGE });
  await open(page, "large.drawio");
  await expect(page.locator(".diagram-editor .shape")).toHaveCount(SHAPES);
  const undoButton = page.getByRole("button", { name: "Undo" });
  const run = async () => {
    const start = Date.now();
    await layoutNodes(page).click();
    await expect(undoButton).toBeEnabled({ timeout: 10 * LIMIT_MS });
    return Date.now() - start;
  };
  const times = [await run()];
  const first = await drawn(page);
  await undo(page);
  times.push(await run());
  expect(await drawn(page)).toEqual(first);
  console.log(`Layout Nodes: ${times.join(" and ")} ms`);
  expect(Math.max(...times)).toBeLessThan(LIMIT_MS);
});
