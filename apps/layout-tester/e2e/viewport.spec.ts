import { expect, type Page } from "@playwright/test";
import { model, vertex } from "../tests/drawio-import/support.ts";
import { open, test } from "./support.ts";

/** Larger than the pane at its real size. */
const large = Array.from({ length: 48 }, (_, i) =>
  vertex(`s${String(i)}`, {
    at: [(i % 8) * 260, Math.floor(i / 8) * 200, 140, 70],
  }),
);

const boxOf = async (page: Page, selector: string) => {
  const box = await page.locator(selector).boundingBox();
  if (!box) throw new Error(`${selector} is not visible`);
  return box;
};

const isAllVisible = async (page: Page) => {
  const pane = await boxOf(page, ".diagram-pane");
  const content = await boxOf(page, ".diagram-editor .viewport");
  return (
    content.x >= pane.x &&
    content.y >= pane.y &&
    content.x + content.width <= pane.x + pane.width &&
    content.y + content.height <= pane.y + pane.height
  );
};

test("Fit shows the whole diagram, + and − zoom, and none is an undo step (AC-27)", async ({
  page,
  tester,
}) => {
  await tester.start({ "large.drawio": model(large.join("")) });
  await open(page, "large.drawio");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const widthOfShape = async () => (await boxOf(page, '[data-id="s0"]')).width;
  // A new diagram is fitted at once.
  expect(await isAllVisible(page)).toBe(true);
  const fitted = await widthOfShape();

  for (let i = 0; i < 8; i += 1) await button("Zoom in").click();
  await expect.poll(widthOfShape).toBeGreaterThan(fitted * 2);
  expect(await isAllVisible(page)).toBe(false);
  const zoomed = await widthOfShape();
  await button("Zoom out").click();
  await expect.poll(widthOfShape).toBeLessThan(zoomed);

  await button("Fit").click();
  await expect.poll(widthOfShape).toBeCloseTo(fitted, 1);
  expect(await isAllVisible(page)).toBe(true);
  await expect(button("Undo")).toBeDisabled();
});
