import { expect, type Page } from "@playwright/test";
import { model, pagesFile, vertex } from "../tests/drawio-import/support.ts";
import { open, test } from "./support.ts";

/** Presses Export SVG; gives the name of the download and the messages before and after it. */
async function exportSvg(page: Page) {
  const messages = page.locator(".message");
  const before = await messages.allTextContents();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export SVG" }).click();
  const name = (await download).suggestedFilename();
  return { name, before, after: await messages.allTextContents() };
}

test("the export is named after the opened file, and shows no message (AC-10, AC-11)", async ({
  page,
  tester,
}) => {
  await tester.start({ "tree.drawio": model(vertex("a", { value: "Root" })) });
  await open(page, "tree.drawio");
  await expect(page.locator(".file-name")).toHaveText("tree.drawio");
  const { name, before, after } = await exportSvg(page);
  expect(name).toBe("tree.svg");
  expect(after).toEqual(before);
});

test("the export of one page of a file is named after the file and the page (AC-10, AC-11)", async ({
  page,
  tester,
}) => {
  await tester.start({
    "tree.drawio": pagesFile([
      ["Page-1", model(vertex("a"))],
      ["Page-2", model(vertex("b"))],
    ]),
  });
  await open(page, "tree.drawio");
  const choice = page.getByRole("dialog", { name: "Choose a page" });
  await choice.getByRole("button", { name: "Page-2" }).click();
  await expect(page.locator(".file-name")).toHaveText("tree.drawio · Page-2");
  const { name, before, after } = await exportSvg(page);
  expect(name).toBe("tree-Page-2.svg");
  expect(after).toEqual(before);
});
