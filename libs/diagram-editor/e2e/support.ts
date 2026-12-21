// Helpers of the e2e specs on mount.html and two.html.
import { expect, type Locator, type Page } from "@playwright/test";

/** The modifier of Mod shortcuts as the page sees it: the devices of Playwright tell their own platform. */
export async function modOf(page: Page): Promise<"Meta" | "Control"> {
  const mac = await page.evaluate(() =>
    /Mac|iPhone|iPad/.test(navigator.userAgent),
  );
  return mac ? "Meta" : "Control";
}

/** Opens a page and waits until each of its editors shows the diagram. */
export async function openPage(page: Page, path: string): Promise<Error[]> {
  const errors: Error[] = [];
  page.on("pageerror", (error) => errors.push(error));
  await page.goto(path);
  if (!path.includes("bare"))
    await expect(page.locator(".shape").first()).toBeVisible();
  return errors;
}

/** The middle of an element on the screen. */
export async function middleOf(element: Locator): Promise<[number, number]> {
  const box = await element.boundingBox();
  if (!box) throw new Error("The element is not visible");
  return [box.x + box.width / 2, box.y + box.height / 2];
}

/** A point of the pane at `dx`, `dy` from its bottom left corner: empty canvas on these pages. */
export async function emptyCanvas(editor: Locator): Promise<[number, number]> {
  const box = await editor.locator(".de-pane").boundingBox();
  if (!box) throw new Error("The pane is not visible");
  return [box.x + 20, box.y + box.height - 20];
}

/** Drags with the left button, in steps, so that the editor sees a move. */
export async function drag(
  page: Page,
  [x, y]: [number, number],
  [dx, dy]: [number, number],
  button: "left" | "right" = "left",
): Promise<void> {
  await page.mouse.move(x, y);
  await page.mouse.down({ button });
  await page.mouse.move(x + dx, y + dy, { steps: 5 });
  await page.mouse.up({ button });
}

/** The names of the events in the log of one editor, in order. */
export const eventsOf = (page: Page, editor: string, name: string) =>
  page.evaluate(
    ([who, what]) =>
      window.log.filter((e) => e.editor === who && e.name === what),
    [editor, name] as const,
  );
