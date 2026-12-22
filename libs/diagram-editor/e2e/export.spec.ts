// Export SVG in a real browser (spec 0006): its place, the keyboard, its disabled state, the download and its speed.
import { expect, test, type Download, type Page } from "@playwright/test";
import { eventsOf, middleOf, openPage } from "./support.ts";

const LABELS = ["Shape a", "Shape b", "Shape c", "leads to"];

/** The text of a download, as the browser saved it. */
async function textOf(download: Download): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of await download.createReadStream())
    chunks.push(Buffer.from(chunk as Uint8Array));
  return Buffer.concat(chunks).toString("utf8");
}

/** Parses the text in the page as SVG: whether it is valid, and its texts. */
const parsed = (page: Page, text: string) =>
  page.evaluate((svg) => {
    const document = new DOMParser().parseFromString(svg, "image/svg+xml");
    return {
      valid: document.querySelector("parsererror") === null,
      root: document.documentElement.namespaceURI,
      texts: [...document.querySelectorAll("text")].map(
        (text) => text.textContent,
      ),
    };
  }, text);

/** Runs `press` and gives the download it starts, with its text. */
async function downloadOf(page: Page, press: () => Promise<void>) {
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    press(),
  ]);
  return { name: download.suggestedFilename(), text: await textOf(download) };
}

test.describe("Export SVG (spec 0006)", () => {
  test("the item is after Copy and in the File menu, in no context menu (AC-1, AC-13)", async ({
    page,
  }) => {
    await openPage(page, "/mount.html");
    const toolbar = page.getByRole("toolbar", { name: "Diagram tools" });
    const names = await toolbar
      .getByRole("button")
      .evaluateAll((buttons) =>
        buttons.map(
          (button) =>
            button.getAttribute("aria-label") ?? button.textContent.trim(),
        ),
      );
    expect(names.indexOf("Export SVG")).toBe(
      names.indexOf("Copy for Draw.io") + 1,
    );
    const shape = page.locator('[data-editor="one"] [data-id="a"] rect');
    await page.mouse.click(...(await middleOf(shape.first())), {
      button: "right",
    });
    const context = page.getByRole("menu", { name: "Context menu" });
    await expect(context).toBeVisible();
    await expect(
      context.getByRole("menuitem", { name: "Export SVG" }),
    ).toHaveCount(0);

    await openPage(page, "/mount.html?chrome=menubar");
    const bar = page.getByRole("menubar", { name: "Diagram menus" });
    await expect(bar.getByRole("menuitem").first()).toHaveText("File");
    await bar.getByRole("menuitem", { name: "File" }).click();
    await expect(
      page
        .getByRole("menu", { name: "File" })
        .getByRole("menuitem", { name: "Export SVG" }),
    ).toBeVisible();
  });
});

test.describe("Export SVG downloads (spec 0006)", () => {
  test("Enter downloads diagram.svg, which parses and holds every label (AC-7, AC-8, AC-13)", async ({
    page,
  }) => {
    const errors = await openPage(page, "/mount.html");
    const button = page.getByRole("button", { name: "Export SVG" });
    await button.focus();
    const file = await downloadOf(page, () => page.keyboard.press("Enter"));
    expect(file.name).toBe("diagram.svg");
    expect(file.text.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(
      true,
    );
    const svg = await parsed(page, file.text);
    expect(svg.valid).toBe(true);
    expect(svg.root).toBe("http://www.w3.org/2000/svg");
    expect(svg.texts).toEqual(expect.arrayContaining(LABELS));
    // The host is told the same file it downloaded.
    const [told] = await eventsOf(page, "one", "command");
    expect(told?.detail).toEqual({
      id: "export-svg",
      ok: true,
      svg: { text: file.text, fileName: "diagram.svg" },
    });
    expect(errors).toEqual([]);
  });

  test("the menu bar's entry runs with Enter, with the host's file name (AC-7, AC-13)", async ({
    page,
  }) => {
    await openPage(page, "/mount.html?chrome=menubar");
    await page.evaluate(() => {
      window.editors["one"]?.setOptions({ svgFileName: "report" });
    });
    await page.getByRole("menuitem", { name: "File" }).click();
    await page.getByRole("menuitem", { name: "Export SVG" }).focus();
    const file = await downloadOf(page, () => page.keyboard.press("Enter"));
    expect(file.name).toBe("report.svg");
    expect((await parsed(page, file.text)).texts).toEqual(
      expect.arrayContaining(LABELS),
    );
  });
});

test.describe("Export SVG state (spec 0006)", () => {
  test("is disabled while the diagram has no shapes (AC-2, AC-13)", async ({
    page,
  }) => {
    await openPage(page, "/mount.html");
    const button = page.getByRole("button", { name: "Export SVG" });
    await expect(button).toBeEnabled();
    await page.evaluate(() => {
      window.editors["one"]?.open({ shapes: [], edges: [] });
    });
    await expect(button).toBeDisabled();

    await openPage(page, "/mount.html?chrome=menubar");
    await page.evaluate(() => {
      window.editors["one"]?.open({ shapes: [], edges: [] });
    });
    await page.getByRole("menuitem", { name: "File" }).click();
    await expect(
      page.getByRole("menuitem", { name: "Export SVG" }),
    ).toBeDisabled();
  });
});

test.describe("Export SVG speed (spec 0006)", () => {
  // Skipped outside Chromium: the spec sets the speed for Chromium only (AC-12).
  test.skip(
    ({ browserName }) => browserName !== "chromium",
    "The speed is measured in Chromium (AC-12)",
  );

  test("exports 500 shapes and 800 edges in under a second (AC-12)", async ({
    page,
  }) => {
    await openPage(page, "/mount.html?big");
    await expect(page.locator(".shape")).toHaveCount(500);
    const result = await page.evaluate(() => {
      const editor = window.editors["one"];
      if (!editor) throw new Error("No editor");
      const start = performance.now();
      let told = 0;
      const stop = editor.on("command", () => {
        told = performance.now() - start;
      });
      editor.run("export-svg");
      stop();
      return told;
    });
    expect(result).toBeGreaterThan(0);
    expect(result).toBeLessThan(1000);
  });
});

test("a drag ends before the export, which then shows the moved shape (edge case)", async ({
  page,
}) => {
  await openPage(page, "/mount.html");
  const shape = page.locator('[data-editor="one"] [data-id="a"] rect').first();
  const [x, y] = await middleOf(shape);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 40, y + 40, { steps: 5 });
  await page.mouse.up();
  const file = await downloadOf(page, () =>
    page.getByRole("button", { name: "Export SVG" }).click(),
  );
  const moved = await page.evaluate(
    () =>
      window.editors["one"]?.diagram()?.shapes.find(({ id }) => id === "a")?.x,
  );
  expect(moved).not.toBe(40);
  expect(file.text).toContain('data-id="a"');
});
