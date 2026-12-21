import { expect, test } from "@playwright/test";
import { drag, eventsOf, middleOf, modOf, openPage } from "./support.ts";

test("mount shows the editor; setOptions changes its items (AC-5)", async ({
  page,
}) => {
  const errors = await openPage(page, "/mount.html");
  // The page's own code has no Preact: it only calls mount.
  await expect(page.locator(".shape")).toHaveCount(3);
  const toolbar = page.getByRole("toolbar", { name: "Diagram tools" });
  await expect(toolbar.getByRole("button", { name: "Save…" })).toBeVisible();
  await page.evaluate(() => {
    window.editors["one"]?.setOptions({
      hide: ["copy"],
      items: [{ id: "file-name", kind: "status", label: "other.json" }],
    });
  });
  await expect(toolbar.getByRole("button", { name: "Save…" })).toHaveCount(0);
  await expect(
    toolbar.getByRole("button", { name: "Copy for Draw.io" }),
  ).toHaveCount(0);
  await expect(toolbar.getByText("other.json")).toBeVisible();
  expect(errors).toEqual([]);
});

test("destroy leaves the element empty, and a shortcut then runs nothing (AC-5)", async ({
  page,
}) => {
  const errors = await openPage(page, "/mount.html");
  const mod = await modOf(page);
  const editor = page.locator('[data-editor="one"]');
  await drag(
    page,
    await middleOf(editor.locator('[data-id="a"] rect').first()),
    [0, 120],
  );
  await expect.poll(() => eventsOf(page, "one", "change")).toHaveLength(1);
  await page.evaluate(() => {
    window.editors["one"]?.destroy();
  });
  await expect(editor).toBeEmpty();
  expect(await editor.evaluate((element) => element.childNodes.length)).toBe(0);
  await page.locator("#outside").click();
  await page.keyboard.press(`${mod}+z`);
  await page.keyboard.press(`${mod}+s`);
  expect(await eventsOf(page, "one", "change")).toHaveLength(1);
  expect(await eventsOf(page, "one", "action")).toEqual([]);
  expect(errors).toEqual([]);
});

test("the host is told one change per drag, saved or not, the selection and the view (AC-17)", async ({
  page,
}) => {
  await openPage(page, "/mount.html");
  const mod = await modOf(page);
  const editor = page.locator('[data-editor="one"]');
  const saved = async () =>
    (await eventsOf(page, "one", "change")).map(
      ({ detail }) => (detail as { saved: boolean }).saved,
    );
  await drag(
    page,
    await middleOf(editor.locator('[data-id="a"] rect').first()),
    [0, 120],
  );
  await expect.poll(saved).toEqual([false]);
  expect(await eventsOf(page, "one", "selection")).toEqual([
    { editor: "one", name: "selection", detail: { ids: ["a"] } },
  ]);
  await page.evaluate(() => {
    window.editors["one"]?.markSaved();
  });
  await page.keyboard.press(`${mod}+z`);
  await expect.poll(saved).toEqual([false, false]);
  await page.keyboard.press(`${mod}+Shift+z`);
  await expect.poll(saved).toEqual([false, false, true]);

  const views = (await eventsOf(page, "one", "view")).length;
  const pane = await editor.locator(".de-pane").boundingBox();
  if (!pane) throw new Error("No pane");
  await drag(
    page,
    [pane.x + 20, pane.y + pane.height - 20],
    [40, -30],
    "right",
  );
  await expect
    .poll(async () => (await eventsOf(page, "one", "view")).length)
    .toBeGreaterThan(views);
});
