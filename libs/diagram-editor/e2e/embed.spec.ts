import { expect, test } from "@playwright/test";

test("a page without the tester draws a diagram, moves a shape and undoes it (AC-9)", async ({
  page,
}) => {
  const errors: Error[] = [];
  page.on("pageerror", (error) => errors.push(error));
  await page.goto("/");

  const shape = page.locator('[data-id="a"] rect').first();
  const route = page.locator('[data-id="a-b"] .route');
  const undo = page.getByRole("button", { name: "Undo" });
  await expect(page.locator(".shape")).toHaveCount(3);
  await expect(page.getByText("Shape a")).toBeVisible();
  await expect(page.getByText("leads to")).toBeVisible();
  await expect(route).toHaveAttribute("d", "M160 70 L280 200 L400 70");
  await expect(undo).toBeDisabled();

  const before = await shape.boundingBox();
  if (!before) throw new Error("The shape is not visible");
  const [x, y] = [before.x + 60, before.y + 30];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 33, y + 160, { steps: 5 });
  // Before the drop: the shape follows, and the edge is drawn anew without its bend point.
  await expect(shape).toHaveAttribute("y", "200");
  await expect(route).toHaveAttribute("d", /^M[^L]+ L[^L]+$/);
  await expect(undo).toBeDisabled();
  await page.mouse.up();
  await expect(shape).toHaveAttribute("y", "200");

  await undo.click();
  await expect(shape).toHaveAttribute("x", "40");
  await expect(shape).toHaveAttribute("y", "40");
  await expect(route).toHaveAttribute("d", "M160 70 L280 200 L400 70");
  await expect(undo).toBeDisabled();
  expect(errors).toEqual([]);
});

test("a click selects the edge beside the pointer, a shape, or nothing", async ({
  page,
}) => {
  await page.goto("/");
  const pane = page.locator(".diagram-editor");
  // On the second segment of the edge, 3 pixels beside the line.
  await pane.click({ position: { x: 340, y: 138 } });
  await expect(page.locator(".end-handle")).toHaveCount(2);
  await pane.click({ position: { x: 460, y: 330 } });
  await expect(page.locator('[data-id="c"] .selection-outline')).toBeVisible();
  await pane.click({ position: { x: 700, y: 450 } });
  await expect(page.locator(".selection-outline")).toHaveCount(0);
});
