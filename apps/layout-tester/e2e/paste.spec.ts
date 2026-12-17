import { expect } from "@playwright/test";
import { fixture } from "../tests/drawio-import/support.ts";
import { paste, test } from "./support.ts";

test("shapes copied in draw.io desktop are pasted (AC-14)", async ({
  page,
  tester,
}) => {
  await tester.start({});
  const shapes = page.locator(".diagram-editor .shape");
  const texts = [fixture("clipboard.txt"), fixture("clipboard.html")] as const;
  await paste(page, ...texts);
  await expect(shapes).toHaveCount(9);
  await expect(page.locator(".diagram-editor .route")).toHaveCount(3);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
});

test("the XML text of a draw.io diagram replaces the open one (AC-14)", async ({
  page,
  tester,
}) => {
  await tester.start({});
  await paste(page, "", fixture("clipboard.html"));
  await expect(page.locator('.shape[data-id="2"]')).toHaveText(/Container/);
  await paste(page, fixture("shapes.drawio"));
  await expect(page.locator('.shape[data-id="box"]')).toHaveText(/Container/);
  await expect(page.locator('.shape[data-id="2"]')).toHaveCount(0);
});
