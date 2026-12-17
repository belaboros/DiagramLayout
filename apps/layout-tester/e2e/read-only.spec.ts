import { expect } from "@playwright/test";
import { fixture } from "../tests/drawio-import/support.ts";
import { stateOfFolder } from "../tests/folder.ts";
import {
  fixture as ontology,
  layoutName,
} from "../tests/ontology-import/support.ts";
import { FRAME_FILE, FRAME_LAYOUT, IDS } from "./frame-scene.ts";
import {
  clickAt,
  copy,
  drag,
  layOut,
  open,
  paste,
  pointsOf,
  test,
  undo,
} from "./support.ts";

test("a session with every function changes no file (AC-29, AC-35)", async ({
  page,
  tester,
}) => {
  const root = await tester.start({
    ...ontology("acme-b-v2.0"),
    "shapes.drawio": fixture("shapes.drawio"),
    [`sub/${FRAME_FILE}`]: FRAME_LAYOUT,
  });
  const before = stateOfFolder(root);
  expect(before.length).toBeGreaterThan(8);
  const title = page.locator(".file-name");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });

  for (const name of [layoutName(3), "shapes.drawio"]) {
    await open(page, name);
    await expect(title).toHaveText(name);
    await layOut(page);
  }
  await open(page, "sub/");
  await page.getByRole("button", { name: FRAME_FILE }).click();
  await expect(title).toHaveText(`sub/${FRAME_FILE}`);

  await button("Choose the algorithm").click();
  await page.getByRole("menuitemradio").first().click();
  const route = await pointsOf(page, IDS.outside);
  expect(route).toHaveLength(2);
  // A shape, a frame over its border, its size, an end and a label.
  await drag(page, [760, 430], [700, 350]);
  await undo(page);
  await drag(page, [100, 70], [20, 20]);
  await undo(page);
  await clickAt(page, [60, 250]);
  await drag(page, [500, 150], [540, 150]);
  await undo(page);
  await clickAt(page, [760, 130]);
  await drag(page, [760, 100], [730, 100]);
  expect((await pointsOf(page, IDS.outside))[0]).toEqual([730, 100]);
  await undo(page);
  await expect.poll(() => pointsOf(page, IDS.outside)).toEqual(route);
  await button("Redo").click();
  for (const name of ["Fit", "Zoom in", "Zoom out"]) await button(name).click();

  // Nothing is selected, so everything is copied.
  await clickAt(page, [600, 20]);
  const xml = await copy(page);
  await paste(page, xml);
  await expect(title).toHaveText("Pasted diagram");
  await expect(page.locator(".diagram-editor .shape")).toHaveCount(5);
  expect(stateOfFolder(root)).toEqual(before);
});
