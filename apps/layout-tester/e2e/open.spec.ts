import { expect } from "@playwright/test";
import { edge, model, vertex } from "../tests/drawio-import/support.ts";
import { open, paste, route, test } from "./support.ts";

const good = model(
  vertex("a") +
    vertex("b", { at: [300, 0, 100, 50] }) +
    edge("e", "a b", { bends: [[200, 200]] }),
);
const BENT = /^M\S+ \S+ L200 200 L\S+ \S+$/;

test("opening keeps the bend points and is no undo step (AC-17)", async ({
  page,
  tester,
}) => {
  await tester.start({ "good.drawio": good });
  await open(page, "good.drawio");
  await expect.poll(() => route(page, "e")).toMatch(BENT);
  await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Redo" })).toBeDisabled();
});

test("a damaged file and ordinary text leave the diagram and its history (AC-16)", async ({
  page,
  tester,
}) => {
  await tester.start({
    "good.drawio": good,
    "damaged.drawio": good.slice(0, -30),
    "damaged.owl.ttl.L1.json": "{",
  });
  await open(page, "good.drawio");
  await page.getByRole("button", { name: "Layout Edges" }).click();
  const straight = "M100 25 L300 25";
  await expect.poll(() => route(page, "e")).toBe(straight);

  const problem = page.locator(".message.problem");
  for (const name of ["damaged.drawio", "damaged.owl.ttl.L1.json"]) {
    await open(page, name);
    await expect(problem).toContainText(`${name} can't be opened: `);
  }
  await page.getByRole("button", { name: "Close" }).click();
  await paste(page, "Ordinary text");
  await expect(problem).toContainText("This isn't a draw.io diagram");

  expect(await route(page, "e")).toBe(straight);
  await expect(page.locator(".file-name")).toHaveText("good.drawio");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect.poll(() => route(page, "e")).toMatch(BENT);
  await page.getByRole("button", { name: "Redo" }).click();
  await expect.poll(() => route(page, "e")).toBe(straight);
});
