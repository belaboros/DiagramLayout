import { expect, test as base, type Page } from "@playwright/test";
import type { Box } from "@diagram-layout/diagram-editor";
import type { Point } from "@diagram-layout/edge-layouter";
import path from "node:path";
import { startServer } from "../src/server/index.ts";
import { createFolder, removeFolder } from "../tests/folder.ts";

/** Opens a file of the start folder with the file browser. */
export async function open(page: Page, name: string) {
  const browser = page.getByRole("dialog", { name: "Open a diagram" });
  // It is already open at the start.
  if (!(await browser.isVisible()))
    await page.getByRole("button", { name: "Open…" }).click();
  await browser.getByRole("button", { name, exact: true }).click();
}

/**
 * Cmd or Ctrl, as the editor's shortcuts take it: by the page's user agent. Playwright's "Desktop Chrome" claims
 * Windows and "Desktop Safari" macOS, whatever the computer is, so "ControlOrMeta" would not always match.
 */
export async function modOf(page: Page): Promise<"Meta" | "Control"> {
  const isMac = await page.evaluate(() =>
    /Mac|iPhone|iPad/.test(navigator.userAgent),
  );
  return isMac ? "Meta" : "Control";
}

/** What the browser does at Cmd/Ctrl+V, without the clipboard of the computer. */
export const paste = (page: Page, plain: string, html = "") =>
  page.evaluate(
    (texts) => {
      const clipboardData = new DataTransfer();
      for (const [type, text] of texts)
        if (text) clipboardData.setData(type, text);
      document.body.dispatchEvent(
        new ClipboardEvent("paste", {
          clipboardData,
          bubbles: true,
          cancelable: true,
        }),
      );
    },
    [
      ["text/plain", plain],
      ["text/html", html],
    ] as const,
  );

/**
 * Presses "Copy for Draw.io" and gives what is on the clipboard then. Headless Chromium has a clipboard of its
 * own, apart from the one of the computer. WebKit doesn't let a test read it, so there the test takes its place.
 */
export async function copy(page: Page): Promise<string> {
  const context = page.context();
  const isChromium = context.browser()?.browserType().name() === "chromium";
  if (isChromium)
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.evaluate(async (isReal) => {
    let copied = "nothing";
    if (!isReal)
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: {
          writeText: (text: string) => {
            copied = text;
            return Promise.resolve();
          },
          readText: () => Promise.resolve(copied),
        },
      });
    await navigator.clipboard.writeText(copied);
  }, isChromium);
  await page.getByRole("button", { name: "Copy for Draw.io" }).click();
  await expect(page.locator(".message")).toHaveCount(1);
  return page.evaluate(() => navigator.clipboard.readText());
}

/** The points of the route of an edge. */
export const route = (page: Page, id: string) =>
  page.locator(`.diagram-editor [data-id="${id}"] .route`).getAttribute("d");

/** The numbers of a route. */
const numbersIn = (path: string) => path.match(/-?[\d.]+/g)?.map(Number) ?? [];

/** Whether every straight stretch of a drawn route is horizontal or vertical; its bends may be arcs. */
export function isRightAngled(path: string): boolean {
  let [x, y] = [Number.NaN, Number.NaN];
  for (const command of path.match(/[MLA][^MLA]*/g) ?? []) {
    const [nextX = Number.NaN, nextY = Number.NaN] = numbersIn(
      command.slice(1),
    ).slice(-2);
    if (command.startsWith("L") && x !== nextX && y !== nextY) return false;
    [x, y] = [nextX, nextY];
  }
  return path !== "";
}

/** The points of the route of an edge, as they are drawn now. */
export async function pointsOf(page: Page, id: string): Promise<Point[]> {
  const numbers = numbersIn((await route(page, id)) ?? "");
  return numbers.flatMap((x, i) =>
    i % 2 === 0 ? [[x, numbers[i + 1] ?? Number.NaN] as const] : [],
  );
}

/** The texts, boxes and routes that are drawn now, in their order. */
export async function drawn(page: Page) {
  const content = page.locator(".diagram-editor .viewport");
  const { shapes, routes } = await content.evaluate((all) => ({
    shapes: Array.from(all.querySelectorAll(".shape"), (one) => {
      const outline = one.firstElementChild as SVGGraphicsElement;
      const { x, y, width, height } = outline.getBBox();
      return { text: one.textContent, box: [x, y, width, height] };
    }),
    routes: Array.from(
      all.querySelectorAll(".route"),
      (one) => one.getAttribute("d") ?? "",
    ),
  }));
  return { shapes, routes: routes.map(numbersIn) };
}

/** The box of a shape in the diagram, as it is drawn now. */
export const boxOf = (page: Page, id: string): Promise<Box> =>
  shape(page, id).evaluate((element) => {
    const outline = element.firstElementChild as SVGGraphicsElement;
    const { x, y, width, height } = outline.getBBox();
    return { x, y, w: width, h: height };
  });

export const centreOf = ({ x, y, w, h }: Box): Point => [x + w / 2, y + h / 2];

/** From a point of the diagram to the window. */
const onScreen = (page: Page, point: Point) =>
  page.locator(".diagram-editor .viewport").evaluate((element, [x, y]) => {
    const matrix = (element as SVGGraphicsElement).getScreenCTM() ?? undefined;
    const { x: left, y: top } = new DOMPoint(x, y).matrixTransform(matrix);
    return [left, top] as const;
  }, point);

/** Drags from one point of the diagram to another, without the drop: that is `page.mouse.up()`. */
export async function hold(page: Page, from: Point, to: Point) {
  const [start, end] = [await onScreen(page, from), await onScreen(page, to)];
  await page.mouse.move(...start);
  await page.mouse.down();
  await page.mouse.move(...end, { steps: 5 });
}

export async function drag(page: Page, from: Point, to: Point) {
  await hold(page, from, to);
  await page.mouse.up();
}

/** With Alt held nothing snaps. */
export async function withAlt(page: Page, action: () => Promise<void>) {
  await page.keyboard.down("Alt");
  await action();
  await page.keyboard.up("Alt");
}

/** Clicks on a point of the diagram. */
export async function clickAt(page: Page, point: Point) {
  await page.mouse.click(...(await onScreen(page, point)));
}

export const undo = (page: Page) =>
  page.getByRole("button", { name: "Undo" }).click();

export const layOut = (page: Page) =>
  page.getByRole("button", { name: "Layout Edges" }).click();

/** Within 1 unit, as the spec allows for rounding. */
export function expectNear(actual: Point | undefined, expected: Point) {
  const [x, y] = actual ?? [Number.NaN, Number.NaN];
  const distance = Math.hypot(x - expected[0], y - expected[1]);
  expect(distance, `${String(actual)} near ${String(expected)}`).toBeLessThan(
    1,
  );
}

/** Expects that a straight route goes through this point if it is made longer. */
export function expectAimedAt(points: readonly Point[], [x, y]: Point) {
  expect(points).toHaveLength(2);
  const [[x1, y1], [x2, y2]] = points as [Point, Point];
  const area = (x2 - x1) * (y - y1) - (y2 - y1) * (x - x1);
  expect(Math.abs(area) / Math.hypot(x2 - x1, y2 - y1)).toBeLessThan(1);
}

export function expectOnBorder(point: Point | undefined, box: Box) {
  const [x, y] = point ?? [Number.NaN, Number.NaN];
  const inside = [x - box.x, box.x + box.w - x, y - box.y, box.y + box.h - y];
  expect(Math.abs(Math.min(...inside))).toBeLessThan(1);
}

export const shape = (page: Page, id: string) =>
  page.locator(`.diagram-editor .shape[data-id="${id}"]`);

export interface Tester {
  /** Starts the tester with these files (path: text) and opens its page; returns the start folder. */
  start: (files: Readonly<Record<string, string>>) => Promise<string>;
}

/** Fails if the page has an error, also one that the Content-Security-Policy causes. */
export const test = base.extend<{ tester: Tester }>({
  tester: async ({ page }, use) => {
    const cleanUps: (() => unknown)[] = [];
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    await use({
      start: async (files) => {
        const root = createFolder(files);
        cleanUps.push(() => {
          removeFolder(root);
        });
        const uiDir = path.join(import.meta.dirname, "../dist");
        const server = await startServer({ root, uiDir, port: 0 });
        cleanUps.push(server.close);
        await page.goto(server.url);
        return root;
      },
    });
    for (const cleanUp of cleanUps.reverse()) await cleanUp();
    expect(errors).toEqual([]);
  },
});
