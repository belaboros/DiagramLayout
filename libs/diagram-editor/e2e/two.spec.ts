import { expect, test } from "@playwright/test";
import { drag, eventsOf, middleOf, modOf, openPage } from "./support.ts";

test("two editors: Cmd/Ctrl+Z goes to the one last clicked, and only its listeners are told (AC-19)", async ({
  page,
}) => {
  const errors = await openPage(page, "/two.html");
  const mod = await modOf(page);
  const one = page.locator('[data-editor="one"]');
  const two = page.locator('[data-editor="two"]');
  await expect(page.locator(".de-editor")).toHaveCount(2);
  const shapeIn = (editor: typeof one) =>
    editor.locator('[data-id="a"] rect').first();

  await drag(page, await middleOf(shapeIn(one)), [0, 100]);
  await drag(page, await middleOf(shapeIn(two)), [0, 100]);
  const movedOne = await shapeIn(one).getAttribute("y");
  const movedTwo = await shapeIn(two).getAttribute("y");
  expect(movedOne).not.toBe("40");
  expect(movedTwo).not.toBe("40");

  // Clicking the pane of the first editor makes it the one the shortcuts go to.
  const pane = await one.locator(".de-pane").boundingBox();
  if (!pane) throw new Error("No pane");
  await page.mouse.click(pane.x + 20, pane.y + pane.height - 20);
  await page.keyboard.press(`${mod}+z`);
  await expect(shapeIn(one)).toHaveAttribute("y", "40");
  await expect(shapeIn(two)).toHaveAttribute("y", movedTwo ?? "");
  expect(await eventsOf(page, "one", "change")).toHaveLength(2);
  expect(await eventsOf(page, "two", "change")).toHaveLength(1);
  expect(errors).toEqual([]);
});
