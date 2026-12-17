import { expect, type Page } from "@playwright/test";
import {
  edge,
  fixture,
  model,
  pagesFile,
  vertex,
  withCompressedPage,
} from "../tests/drawio-import/support.ts";
import { open, shape, test } from "./support.ts";

const shapes = (page: Page) => page.locator(".diagram-editor .shape");

test("a draw.io file opens compressed and uncompressed (AC-13)", async ({
  page,
  tester,
}) => {
  const sample = fixture("shapes.drawio");
  await tester.start({
    "plain.drawio": sample,
    "packed.xml": withCompressedPage(sample),
  });
  for (const name of ["plain.drawio", "packed.xml"]) {
    await open(page, name);
    await expect(page.locator(".file-name")).toHaveText(name);
    await expect(shapes(page)).toHaveCount(9);
    await expect(shape(page, "diamond").locator("text")).toHaveText([
      "Bold",
      "& more",
    ]);
    await expect(shape(page, "ellipse").locator("ellipse")).toHaveCount(1);
    await expect(shape(page, "cylinder")).toHaveText("Cylinder");
    await expect(page.locator(".diagram-editor .route")).toHaveCount(3);
    await expect(page.locator(".message")).toHaveCount(0);
  }
});

test("of two pages the user chooses one (AC-13)", async ({ page, tester }) => {
  await tester.start({
    "two.drawio": pagesFile([
      ["First", model(vertex("a"))],
      ["Second", model(vertex("b"))],
    ]),
  });
  await open(page, "two.drawio");
  const choice = page.getByRole("dialog", { name: "Choose a page" });
  await expect(choice.getByRole("listitem")).toHaveText(["First", "Second"]);
  await choice.getByRole("button", { name: "Second" }).click();
  await expect(shape(page, "b")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator(".file-name")).toHaveText("two.drawio · Second");
});

test("a loose edge is left out with a message (AC-15)", async ({
  page,
  tester,
}) => {
  await tester.start({
    "loose.drawio": model(
      vertex("a") +
        vertex("b", { at: [300, 0, 100, 50] }) +
        edge("ok", "a b") +
        edge("loose", "a -"),
    ),
  });
  await open(page, "loose.drawio");
  await expect(page.getByRole("alert")).toContainText("1 edge was left out");
  await expect(shapes(page)).toHaveCount(2);
  await expect(page.locator(".diagram-editor .route")).toHaveCount(1);
});
