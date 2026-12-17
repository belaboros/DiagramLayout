import { expect, type Page } from "@playwright/test";
import {
  fixture,
  layoutName,
  TURTLE,
} from "../tests/ontology-import/support.ts";
import { open, test } from "./support.ts";

const ofSample = (level: number) => `expected.L${String(level)}.json`;

/** The files that a user would have, without the expected results beside them. */
const sample = () => {
  const entries = Object.entries(fixture("acme-b-v2.0"));
  return Object.fromEntries(
    entries.filter(([name]) => name.startsWith(TURTLE)),
  );
};

async function openLevel(page: Page, level: number) {
  await open(page, layoutName(level));
  await expect(page.getByRole("dialog")).toHaveCount(0);
}

const shape = (page: Page, name: string) =>
  page.locator(`.diagram-editor .shape[data-id$="#${name}"]`);

interface Expected {
  shapes: { role: string }[];
  edges: object[];
  grids: { dots: string[] }[];
}

test("every level of an ontology opens with its names, frames, grid and routes (AC-11, AC-17)", async ({
  page,
  tester,
}) => {
  await tester.start(sample());
  for (const level of [1, 2, 3, 4]) {
    await openLevel(page, level);
    const { shapes, edges, grids } = JSON.parse(
      fixture("acme-b-v2.0")[ofSample(level)] ?? "",
    ) as Expected;
    const count = (role: string) =>
      shapes.filter((one) => one.role === role).length;
    for (const role of ["shape", "frame", "grid", "bar", "heading"])
      await expect(
        page.locator(`.diagram-editor [class="shape ${role}"]`),
      ).toHaveCount(count(role));
    await expect(page.locator(".diagram-editor .route")).toHaveCount(
      edges.length,
    );
    await expect(page.locator(".grid-dot")).toHaveCount(
      grids.flatMap(({ dots }) => dots).length,
    );
    await expect(page.locator(".message")).toHaveCount(0);
  }
  await expect(shape(page, "AIApp")).toContainText("AI App");
  await expect(shape(page, "AIApp")).toContainText("⊑ PlatformResource");
  await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
});

test("without the Turtle file and a lower level the diagram opens with messages (AC-12, AC-36)", async ({
  page,
  tester,
}) => {
  const files = sample();
  await tester.start({
    [layoutName(2)]: files[layoutName(2)] ?? "",
    [layoutName(3)]: files[layoutName(3)] ?? "",
  });
  await openLevel(page, 3);
  await expect(shape(page, "AIApp")).toHaveText("AIApp");
  const messages = page.getByRole("alert");
  await expect(messages.filter({ hasText: `${TURTLE}:` })).toHaveCount(1);
  await expect(messages.filter({ hasText: `${layoutName(1)}:` })).toContainText(
    "PlatformResource",
  );
});

test("a broken Turtle file gives a message with the line (AC-12)", async ({
  page,
  tester,
}) => {
  await tester.start({ ...sample(), [TURTLE]: "@prefix : <a> .\n: oops" });
  await openLevel(page, 1);
  await expect(page.getByRole("alert").first()).toContainText("line 2");
  await expect(shape(page, "AIApp")).toHaveText("AIApp");
});
