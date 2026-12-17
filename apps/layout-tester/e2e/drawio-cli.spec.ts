// Opens the copies with the command line of draw.io desktop, where it is installed (AC-28).
import { expect, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fixture } from "../tests/drawio-import/support.ts";
import { createFolder, readFolder, removeFolder } from "../tests/folder.ts";
import {
  fixture as ontology,
  layoutName,
} from "../tests/ontology-import/support.ts";
import { copy, open, test } from "./support.ts";

const DRAWIO = "/Applications/draw.io.app/Contents/MacOS/draw.io";

// Skipped where draw.io desktop isn't installed, for example in CI. The copy is the same in both browsers.
test.skip(
  ({ browserName }) => browserName !== "chromium" || !existsSync(DRAWIO),
  "Needs draw.io desktop, and once is enough",
);

/** The texts in the picture that draw.io makes of a diagram. */
async function textsInDrawio(page: Page, xml: string): Promise<string> {
  const folder = createFolder({ "copy.drawio": xml });
  try {
    const [input, output] = ["copy.drawio", "copy.svg"].map((name) =>
      path.join(folder, name),
    );
    execFileSync(DRAWIO, ["-x", "-f", "svg", "-o", output ?? "", input ?? ""], {
      timeout: 60_000,
      stdio: "pipe",
    });
    const svg = readFolder(folder)["copy.svg"] ?? "";
    return await page.evaluate((text) => {
      const picture = new DOMParser().parseFromString(text, "image/svg+xml");
      const texts = picture.querySelectorAll("text, foreignObject");
      return Array.from(texts, (one) => one.textContent).join("\n");
    }, svg);
  } finally {
    removeFolder(folder);
  }
}

const files = {
  "shapes.drawio": fixture("shapes.drawio"),
  ...ontology("acme-b-v2.0"),
};

for (const name of ["shapes.drawio", layoutName(3)])
  test(`draw.io desktop opens the copy of ${name}`, async ({
    page,
    tester,
  }) => {
    test.setTimeout(90_000);
    await tester.start(files);
    await open(page, name);
    await expect(page.locator(".file-name")).toHaveText(name);
    const texts = await page
      .locator(".diagram-editor .viewport text")
      .allTextContents();
    expect(texts.length).toBeGreaterThan(8);
    const inDrawio = await textsInDrawio(page, await copy(page));
    for (const text of texts) expect(inDrawio).toContain(text.trim());
  });
