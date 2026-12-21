import { expect, test, type Page } from "@playwright/test";
import { openPage } from "./support.ts";

const HOST_THEME = `
  :root {
    --de-toolbar-bg: rgb(10, 20, 30);
    --de-grid-minor: rgb(200, 0, 0);
    --de-grid-major: rgb(0, 0, 200);
  }
`;

test("a host stylesheet colours the toolbar and the grid lines (AC-18)", async ({
  page,
}) => {
  await openPage(page, "/mount.html");
  await page.addStyleTag({ content: HOST_THEME });
  const toolbar = page.getByRole("toolbar", { name: "Diagram tools" });
  await expect(toolbar).toHaveCSS("background-color", "rgb(10, 20, 30)");
  const lines = page.locator('[data-editor="one"] pattern path');
  await expect(lines.first()).toHaveCSS("stroke", "rgb(200, 0, 0)");
  await expect(lines.last()).toHaveCSS("stroke", "rgb(0, 0, 200)");
});

/** Every computed style of the host's own elements. */
const hostStyles = (page: Page) =>
  page.evaluate(() =>
    ["body", ".host-text", "#outside", "#field"].map((selector) => {
      const element = document.querySelector(selector);
      if (!element) throw new Error(`No ${selector}`);
      const style = getComputedStyle(element);
      return Object.fromEntries(
        [...style].map((name) => [name, style.getPropertyValue(name)]),
      );
    }),
  );

test("the editor's styles change nothing outside its container (AC-18)", async ({
  page,
}) => {
  await openPage(page, "/mount.html?bare");
  await expect(page.locator(".de-editor")).toHaveCount(0);
  const without = await hostStyles(page);
  await openPage(page, "/mount.html");
  await expect(page.locator(".de-editor")).toHaveCount(1);
  expect(await hostStyles(page)).toEqual(without);
});
