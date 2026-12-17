import { expect, type Page } from "@playwright/test";
import { INSIDE_ROUTE, openFrameScene } from "./frame-scene.ts";
import { clickAt, drag, drawn, hold, layOut, test, undo } from "./support.ts";

const redo = (page: Page) => page.getByRole("button", { name: "Redo" });

test("Undo and Redo restore each step exactly (AC-26)", async ({
  page,
  tester,
}) => {
  await openFrameScene(page, tester);
  const states = [await drawn(page)];
  const steps = [
    () => drag(page, [760, 430], [700, 350]),
    async () => {
      await clickAt(page, [200, 135]);
      await drag(page, INSIDE_ROUTE[0], [100, 105]);
    },
    () => layOut(page),
  ];
  for (const step of steps) {
    await step();
    const last = states.at(-1);
    await expect.poll(() => drawn(page)).not.toEqual(last);
    states.push(await drawn(page));
  }
  for (const state of states.slice(0, -1).toReversed()) {
    await undo(page);
    await expect.poll(() => drawn(page)).toEqual(state);
  }
  await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
  for (const state of states.slice(1)) {
    await redo(page).click();
    await expect.poll(() => drawn(page)).toEqual(state);
  }
  await expect(redo(page)).toBeDisabled();
});

test("Escape during a drag leaves the layout and the history (AC-26)", async ({
  page,
  tester,
}) => {
  await openFrameScene(page, tester);
  await drag(page, [760, 430], [700, 350]);
  await undo(page);
  const before = await drawn(page);
  await hold(page, [760, 70], [650, 20]);
  await expect.poll(() => drawn(page)).not.toEqual(before);
  await page.keyboard.press("Escape");
  await expect.poll(() => drawn(page)).toEqual(before);
  await page.mouse.up();
  expect(await drawn(page)).toEqual(before);
  await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
  await expect(redo(page)).toBeEnabled();
});
