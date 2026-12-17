import { expect } from "@playwright/test";
import path from "node:path";
import { createFolder, link, removeFolder } from "../tests/folder.ts";
import { test } from "./support.ts";

test("the file browser shows folders and supported files only (AC-10)", async ({
  page,
  tester,
}) => {
  const other = createFolder({ "secret.drawio": "" });
  try {
    const root = await tester.start({
      "b.drawio": "",
      "notes.txt": "",
      "acme.owl.ttl": "",
      "acme.owl.ttl.L2.json": "",
      "sub/c.xml": "",
    });
    link(root, "link.drawio", path.join(other, "secret.drawio"));
    await page.getByRole("button", { name: "Open…" }).click();
    const browser = page.getByRole("dialog", { name: "Open a diagram" });
    const entries = browser.getByRole("listitem");
    await expect(entries).toHaveText([
      "sub/",
      "acme.owl.ttl.L2.json",
      "b.drawio",
    ]);
    await browser.getByRole("button", { name: "sub/" }).click();
    await expect(entries).toHaveText(["../", "c.xml"]);
    await expect(browser).toContainText(`${path.basename(root)}/sub`);
    await browser.getByRole("button", { name: "../" }).click();
    await expect(entries).toHaveCount(3);
    // A problem is shown beside the browser, not behind it.
    await browser.getByRole("button", { name: "b.drawio" }).click();
    const problem = page.getByRole("alert");
    await expect(problem).toContainText("b.drawio can't be opened");
    await problem.getByRole("button", { name: "Dismiss" }).click();
    await browser.getByRole("button", { name: "Close" }).click();
    await expect(browser).toHaveCount(0);
  } finally {
    removeFolder(other);
  }
});
