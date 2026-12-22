import { expect, test } from "@playwright/test";
import { openPage } from "./support.ts";

test.describe("keyboard (AC-21)", () => {
  test("Tab reaches the toolbar; the arrow keys move between its items", async ({
    page,
  }) => {
    await openPage(page, "/mount.html");
    await page.locator("#field").focus();
    await page.keyboard.press("Tab");
    const toolbar = page.getByRole("toolbar", { name: "Diagram tools" });
    await expect(toolbar.getByRole("button", { name: "Open…" })).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await expect(
      toolbar.getByRole("button", { name: "Layout Edges" }),
    ).toBeFocused();
    await page.keyboard.press("ArrowLeft");
    await expect(toolbar.getByRole("button", { name: "Open…" })).toBeFocused();
    await page.keyboard.press("End");
    await expect(toolbar.getByRole("button", { name: "Save…" })).toBeFocused();
    // One tab stop: Tab leaves the toolbar.
    await page.keyboard.press("Tab");
    await expect(toolbar.locator(":focus")).toHaveCount(0);
  });

  test("the algorithm list of Layout Edges opens with the down arrow and closes with Escape", async ({
    page,
  }) => {
    await openPage(page, "/mount.html");
    const choose = page.getByRole("button", { name: "Choose the algorithm" });
    await choose.focus();
    await page.keyboard.press("ArrowDown");
    const list = page.getByRole("menu", { name: "Algorithms" });
    await expect(list).toBeVisible();
    await expect(list.getByRole("menuitemradio").first()).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(list).toHaveCount(0);
    await expect(choose).toBeFocused();
  });
});

test.describe("keyboard in the menu bar (AC-21)", () => {
  test("in the menu bar, Enter or the down arrow opens a menu, the arrows move, Escape closes", async ({
    page,
  }) => {
    await openPage(page, "/mount.html?chrome=menubar");
    const bar = page.getByRole("menubar", { name: "Diagram menus" });
    await expect(bar.getByRole("menuitem")).toHaveText([
      "File",
      "Edit",
      "View",
      "Layout",
    ]);
    await page.locator("#field").focus();
    await page.keyboard.press("Tab");
    const file = bar.getByRole("menuitem", { name: "File" });
    await expect(file).toBeFocused();
    await page.keyboard.press("Enter");
    const fileMenu = page.getByRole("menu", { name: "File" });
    // Open… is placed at the start, before the built-in Export SVG.
    await expect(
      fileMenu.getByRole("menuitem", { name: /^Open…/ }),
    ).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(
      fileMenu.getByRole("menuitem", { name: "Export SVG" }),
    ).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(
      fileMenu.getByRole("menuitem", { name: /^Save…/ }),
    ).toBeFocused();
    await page.keyboard.press("ArrowRight");
    const editMenu = page.getByRole("menu", { name: "Edit" });
    await expect(editMenu).toBeVisible();
    await expect(fileMenu).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(editMenu).toHaveCount(0);
    await expect(bar.getByRole("menuitem", { name: "Edit" })).toBeFocused();
    await page.keyboard.press("ArrowLeft");
    await expect(file).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(fileMenu).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(fileMenu).toHaveCount(0);
  });
});
