import { expect, test } from "@playwright/test";
import { drag, emptyCanvas, eventsOf, middleOf, openPage } from "./support.ts";

test("context menu (AC-15): a right click on a shape selects it; a host item gets its id", async ({
  page,
}) => {
  const errors = await openPage(page, "/mount.html");
  const editor = page.locator('[data-editor="one"]');
  await page.mouse.click(
    ...(await middleOf(editor.locator('[data-id="b"] ellipse').first())),
  );
  await expect(page.locator('[data-id="b"] .selection-outline')).toBeVisible();

  const [x, y] = await middleOf(editor.locator('[data-id="a"] rect').first());
  await page.mouse.click(x, y, { button: "right" });
  const menu = page.getByRole("menu", { name: "Context menu" });
  await expect(menu).toBeVisible();
  await expect(page.locator('[data-id="a"] .selection-outline')).toBeVisible();
  await expect(page.locator('[data-id="b"] .selection-outline')).toHaveCount(0);
  await expect(menu.getByRole("menuitem")).toHaveText([
    "Copy for Draw.io",
    "Info",
  ]);
  await menu.getByRole("menuitem", { name: "Info" }).click();
  await expect(menu).toHaveCount(0);
  expect(await eventsOf(page, "one", "action")).toEqual([
    {
      editor: "one",
      name: "action",
      detail: { id: "info", context: { id: "a" } },
    },
  ]);
  expect(errors).toEqual([]);
});

test("context menu (AC-15): a right click on the canvas offers Select all, Fit and a host item that gets the point", async ({
  page,
}) => {
  await openPage(page, "/mount.html");
  const editor = page.locator('[data-editor="one"]');
  await page.mouse.click(...(await emptyCanvas(editor)), { button: "right" });
  const menu = page.getByRole("menu", { name: "Context menu" });
  await expect(menu.getByRole("menuitem")).toHaveText([
    /^Select all/,
    "Fit",
    "Add here",
  ]);
  await menu.getByRole("menuitem", { name: "Add here" }).click();
  const [action] = await eventsOf(page, "one", "action");
  expect(action?.detail).toMatchObject({
    id: "add",
    context: { point: [expect.any(Number), expect.any(Number)] },
  });
});

test("context menu (AC-15): Escape closes it without effect; a press elsewhere closes it too", async ({
  page,
}) => {
  await openPage(page, "/mount.html");
  const editor = page.locator('[data-editor="one"]');
  const menu = page.getByRole("menu", { name: "Context menu" });
  const selected = page.locator('[data-id="a"] .selection-outline');
  await page.mouse.click(
    ...(await middleOf(editor.locator('[data-id="a"] rect').first())),
  );
  await page.mouse.click(...(await emptyCanvas(editor)), { button: "right" });
  await expect(menu).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  await expect(selected).toBeVisible();
  await page.mouse.click(...(await emptyCanvas(editor)), { button: "right" });
  await expect(menu).toBeVisible();
  await page.locator("#outside").click();
  await expect(menu).toHaveCount(0);
  expect(await eventsOf(page, "one", "action")).toEqual([]);
  expect(await eventsOf(page, "one", "command")).toEqual([]);
});

test("context menu (AC-15): a right drag still pans, and opens no menu", async ({
  page,
}) => {
  await openPage(page, "/mount.html");
  const editor = page.locator('[data-editor="one"]');
  const viewport = editor.locator(".viewport");
  const before = await viewport.getAttribute("transform");
  await drag(page, await emptyCanvas(editor), [60, -40], "right");
  await expect(viewport).not.toHaveAttribute("transform", before ?? "");
  await expect(page.getByRole("menu")).toHaveCount(0);
});
