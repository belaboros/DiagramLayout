import { expect, test } from "@playwright/test";
import { drag, eventsOf, middleOf, modOf, openPage } from "./support.ts";

test.describe("shortcuts (AC-13, AC-14)", () => {
  test("Cmd/Ctrl+S runs the host's Save, which shows its shortcut", async ({
    page,
  }) => {
    await openPage(page, "/mount.html");
    const mod = await modOf(page);
    const save = page.getByRole("button", { name: "Save…" });
    await expect(save).toHaveAttribute(
      "title",
      mod === "Meta" ? "Save… (⌘S)" : "Save… (Ctrl+S)",
    );
    await expect(page.getByRole("button", { name: "Undo" })).toHaveAttribute(
      "title",
      /\((⌘Z|Ctrl\+Z)\)$/,
    );
    await page.locator('[data-editor="one"] .de-pane').click();
    await page.keyboard.press(`${mod}+s`);
    await expect
      .poll(() => eventsOf(page, "one", "action"))
      .toEqual([
        { editor: "one", name: "action", detail: { id: "save", context: {} } },
      ]);
  });

  test("the menu bar shows the shortcut of Save", async ({ page }) => {
    await openPage(page, "/mount.html?chrome=menubar");
    const mod = await modOf(page);
    await page.getByRole("menuitem", { name: "File" }).click();
    await expect(page.getByRole("menuitem", { name: /^Save…/ })).toContainText(
      mod === "Meta" ? "⌘S" : "Ctrl+S",
    );
  });

  test("Cmd/Ctrl+Z undoes with the focus on a host button, not in a host text field", async ({
    page,
  }) => {
    await openPage(page, "/mount.html");
    const mod = await modOf(page);
    const shape = page
      .locator('[data-editor="one"] [data-id="a"] rect')
      .first();
    await drag(page, await middleOf(shape), [0, 120]);
    const moved = await shape.getAttribute("y");
    await page.locator("#field").click();
    await page.keyboard.press(`${mod}+z`);
    await expect(shape).toHaveAttribute("y", moved ?? "");
    await page.locator("#outside").focus();
    await page.keyboard.press(`${mod}+z`);
    await expect(shape).toHaveAttribute("y", "40");
  });

  test("a disabled item's shortcut runs nothing", async ({ page }) => {
    await openPage(page, "/mount.html");
    const mod = await modOf(page);
    await page.evaluate(() => {
      window.editors["one"]?.setOptions({
        items: [
          {
            id: "save",
            kind: "button",
            label: "Save…",
            shortcut: "Mod+S",
            disabled: true,
            action: () => {
              window.log.push({
                editor: "one",
                name: "action",
                detail: "save",
              });
            },
          },
        ],
      });
    });
    await page.locator("#outside").focus();
    await page.keyboard.press(`${mod}+s`);
    expect(await eventsOf(page, "one", "action")).toEqual([]);
  });
});
