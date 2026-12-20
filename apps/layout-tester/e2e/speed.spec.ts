import { expect, type Page } from "@playwright/test";
import { edge, model, vertex } from "../tests/drawio-import/support.ts";
import { hold, open, test } from "./support.ts";

/** AC-33; CI machines are slower and shared. */
const LIMIT_MS = process.env["CI"] ? 200 : 50;
const STEPS = 40;

const [COLUMNS, SHAPES, EDGES] = [20, 200, 300];
/** Shape 0 has 20 edges, the others have 2 or 3. */
const large = model(
  [
    ...Array.from({ length: SHAPES }, (_, i) =>
      vertex(`s${String(i)}`, {
        value: `Shape ${String(i)}`,
        at: [(i % COLUMNS) * 160, Math.floor(i / COLUMNS) * 120, 100, 50],
      }),
    ),
    ...Array.from({ length: EDGES }, (_, i) => {
      const source = i < 20 ? 0 : i % SHAPES;
      const target = (source + 1 + ((i * 37) % (SHAPES - 1))) % SHAPES;
      return edge(`e${String(i)}`, `s${String(source)} s${String(target)}`, {
        value: `Edge ${String(i)}`,
      });
    }),
  ].join(""),
);

/**
 * The time in ms of the next step of the drag that is going on, with drawing. It starts in a frame, so it doesn't
 * count the wait for the screen, and a message that is sent there arrives after the frame is drawn. Also gives where the dragged shape is drawn then.
 */
const timeStep = (page: Page, to: Readonly<{ x: number; y: number }>) =>
  page.evaluate(async ({ x, y }) => {
    const { port1, port2 } = new MessageChannel();
    const drawn = new Promise((resolve) => {
      port1.onmessage = resolve;
    });
    const start = await new Promise<number>((resolve) => {
      requestAnimationFrame(() => {
        resolve(performance.now());
        const move = { clientX: x, clientY: y, buttons: 1 };
        window.dispatchEvent(new PointerEvent("pointermove", move));
        port2.postMessage(undefined);
      });
    });
    await drawn;
    const time = performance.now() - start;
    const shape = document.querySelector('.shape[data-id="s0"] > rect');
    return { time, left: Number(shape?.getAttribute("x")) };
  }, to);

for (const name of ["Center-to-center", "Center-to-center improved"])
  test(`dragging among 200 shapes and 300 edges stays smooth with "${name}" (AC-33; spec 0002, AC-16)`, async ({
    page,
    tester,
  }) => {
    await tester.start({ "large.drawio": large });
    await open(page, "large.drawio");
    await expect(page.locator(".diagram-editor .shape")).toHaveCount(SHAPES);
    await expect(page.locator(".diagram-editor .route")).toHaveCount(EDGES);
    await page.getByRole("button", { name: "Choose the algorithm" }).click();
    await page.getByRole("menu").getByText(name, { exact: true }).click();
    await expect(page.getByRole("button", { name: "Undo" })).toBeEnabled();
    await hold(page, [50, 25], [80, 60]);
    const steps: Awaited<ReturnType<typeof timeStep>>[] = [];
    for (let i = 0; i < STEPS; i += 1)
      steps.push(
        await timeStep(page, { x: 300 + i * 10, y: 300 + (i % 7) * 10 }),
      );
    await page.mouse.up();
    // Every step was drawn within its time: the shape is at another place each time.
    expect(new Set(steps.map(({ left }) => left)).size).toBe(STEPS);
    expect(Math.max(...steps.map(({ time }) => time))).toBeLessThan(LIMIT_MS);
  });
