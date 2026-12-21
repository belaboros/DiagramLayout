import { expect, type Page } from "@playwright/test";
import { model, vertex } from "../tests/drawio-import/support.ts";
import { modOf, open, test } from "./support.ts";

const files = {
  "a.drawio": model(vertex("a")),
  "b.drawio": model(vertex("b", { at: [200, 100, 120, 60] })),
};

const button = (page: Page) => page.getByRole("button", { name: "Grid" });

/** Shown: the button is pressed and the editor draws its grid pattern. */
async function expectGrid(page: Page, isShown: boolean) {
  await expect(button(page)).toHaveAttribute("aria-pressed", String(isShown));
  await expect(page.locator(".diagram-editor pattern")).toHaveCount(
    isShown ? 1 : 0,
  );
}

test("the Grid button hides and shows the grid, also with no diagram open (AC-3)", async ({
  page,
  tester,
}) => {
  await tester.start(files);
  await expect(button(page)).toBeEnabled();
  await expect(button(page)).toHaveAttribute("aria-pressed", "true");
  await button(page).click();
  await expect(button(page)).toHaveAttribute("aria-pressed", "false");
  await button(page).click();
  await expect(button(page)).toHaveAttribute("aria-pressed", "true");

  await open(page, "a.drawio");
  await expectGrid(page, true);
  await button(page).click();
  await expectGrid(page, false);
  await button(page).click();
  await expectGrid(page, true);
});

test("Cmd/Ctrl+Shift+G toggles the grid, the tooltip names it (AC-4)", async ({
  page,
  tester,
}) => {
  await tester.start(files);
  await open(page, "a.drawio");
  await expect(button(page)).toHaveAttribute(
    "title",
    // The platform's form (spec 0003, FR-17; idea Q23).
    /Ctrl\+Shift\+G|⌘⇧G/,
  );
  const mod = await modOf(page);
  await page.keyboard.press(`${mod}+Shift+G`);
  await expectGrid(page, false);
  await page.keyboard.press(`${mod}+Shift+G`);
  await expectGrid(page, true);
});

test("the choice is remembered after a reload and for another file, a fresh browser shows the grid (AC-5)", async ({
  browser,
  page,
  tester,
}) => {
  await tester.start(files);
  await open(page, "a.drawio");
  await button(page).click();
  await expectGrid(page, false);

  await page.reload();
  await open(page, "b.drawio");
  await expectGrid(page, false);

  const fresh = await browser.newContext();
  try {
    const other = await fresh.newPage();
    await other.goto(page.url());
    await open(other, "a.drawio");
    await expectGrid(other, true);
  } finally {
    await fresh.close();
  }
});
