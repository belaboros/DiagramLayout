import { expect } from "@playwright/test";
import { edge, model, vertex } from "../tests/drawio-import/support.ts";
import { copy, drawn, layOut, open, paste, shape, test } from "./support.ts";

const diagram = model(
  [
    vertex("a", { value: "First" }),
    vertex("b", { value: "Second", at: [400, 0, 100, 50], style: "ellipse;" }),
    vertex("c", { value: "Third", at: [200, 300, 100, 50] }),
    edge("p1", "a b"),
    edge("p2", "b a"),
    edge("placed", "a c", {
      style: "exitX=0.25;exitY=1;exitDx=0;exitDy=0;",
      bends: [[100, 200]],
    }),
  ].join(""),
);

test("a copy that is pasted shows the same diagram (AC-28)", async ({
  page,
  tester,
}) => {
  await tester.start({ "a.drawio": diagram });
  await open(page, "a.drawio");
  await layOut(page);
  await shape(page, "b").click();
  await page.keyboard.press("Shift+ArrowDown");
  await page.keyboard.press("Escape");
  const before = await drawn(page);
  const xml = await copy(page);
  await expect(page.getByRole("status")).toContainText(
    "Copied 3 shapes and 3 edges for Draw.io",
  );
  await paste(page, xml);
  await expect(page.locator(".file-name")).toHaveText("Pasted diagram");
  const after = await drawn(page);
  expect(after.shapes).toEqual(before.shapes);
  expect(after.routes).toHaveLength(3);
  for (const [i, route] of before.routes.entries())
    for (const [j, at] of route.entries())
      expect(Math.abs((after.routes[i]?.[j] ?? Number.NaN) - at)).toBeLessThan(
        1,
      );
});

test("with two shapes selected only these and their edges are copied (AC-28)", async ({
  page,
  tester,
}) => {
  await tester.start({ "a.drawio": diagram });
  await open(page, "a.drawio");
  await shape(page, "a").click();
  await shape(page, "c").click({ modifiers: ["Shift"] });
  const xml = await copy(page);
  await expect(page.getByRole("status")).toContainText(
    "Copied 2 shapes and 1 edge for Draw.io",
  );
  await paste(page, xml);
  await expect(page.locator(".diagram-editor .shape")).toHaveText([
    "First",
    "Third",
  ]);
  await expect(page.locator(".diagram-editor .route")).toHaveCount(1);
});

test("an edge alone is not copied, and with no diagram Copy is off (AC-28)", async ({
  page,
  tester,
}) => {
  await tester.start({ "a.drawio": diagram });
  // With no diagram open, the library's Copy for Draw.io is disabled (spec 0003, idea Q21 and Q23).
  await expect(
    page.getByRole("button", { name: "Copy for Draw.io" }),
  ).toBeDisabled();
  await open(page, "a.drawio");
  await page
    .locator('[data-id="p1"] .edge-band')
    .dispatchEvent("pointerdown", { button: 0 });
  await page.locator('[data-id="p1"] .edge-band').dispatchEvent("pointerup");
  await expect(page.locator(".end-handle")).toHaveCount(2);
  expect(await copy(page)).toBe("nothing");
  await expect(page.getByRole("alert")).toContainText("on its own");
});
