// @vitest-environment jsdom
// Layout Edges with its list of algorithms, drawn by `<Editor>` (spec 0003, FR-11). Moved from layout-tester's
// algorithm-menu tests (T13), which covered the tester's own button before.
import { registerAlgorithm, type Point } from "@diagram-layout/edge-layouter";
import { cleanup, fireEvent, render, screen } from "@testing-library/preact";
import { afterEach, expect, onTestFinished, test } from "vitest";
import { createEditor } from "../src/controller/create-editor.ts";
import { Editor } from "../src/editor.tsx";
import type { Diagram } from "../src/index.ts";
import { edge, shape } from "./support.ts";

afterEach(cleanup);

/** Two shapes, and an edge with a bend point between them. */
const BENT_DIAGRAM: Diagram = {
  shapes: [shape("a", [0, 0, 100, 60]), shape("b", [300, 0, 100, 60])],
  edges: [
    edge("a-b", "a", "b", [
      [100, 30],
      [200, 200],
      [300, 30],
    ]),
  ],
};

const showEditor = () => {
  const editor = createEditor({ diagram: BENT_DIAGRAM });
  const { container } = render(<Editor editor={editor} />);
  return { editor, page: container };
};
const route = (page: Element) =>
  page.querySelector('[data-id="a-b"] .route')?.getAttribute("d");
const button = (name: string) =>
  screen.getByRole<HTMLButtonElement>("button", { name });
const press = (name: string) => fireEvent.click(button(name));
const choices = () =>
  screen
    .getAllByRole("menuitemradio")
    .map((item) => [item.textContent, item.getAttribute("aria-checked")]);

const BENT = "M100 30 L200 200 L300 30";
const STRAIGHT = "M100 30 L300 30";

/** Every edge goes through one point high above the shapes. */
function registerSecondAlgorithm() {
  const top: Point = [200, -100];
  const remove = registerAlgorithm({
    id: "over-the-top",
    name: "Over the top",
    route: ({ edges }) =>
      Object.fromEntries(
        edges.map(({ id }) => [id, [[50, 0], top, [350, 0]] as Point[]]),
      ),
  });
  onTestFinished(remove);
}

test("opening lays out nothing; the button does, in one undo step", () => {
  const { page } = showEditor();
  expect(route(page)).toBe(BENT);
  expect(button("Undo").disabled).toBe(true);
  press("Layout Edges");
  expect(route(page)).toBe(STRAIGHT);
  press("Undo");
  expect(route(page)).toBe(BENT);
  expect(button("Undo").disabled).toBe(true);
  press("Redo");
  expect(route(page)).toBe(STRAIGHT);
  expect(button("Redo").disabled).toBe(true);
});

test("the list has every algorithm of edge-layouter, also one registered later", () => {
  registerSecondAlgorithm();
  showEditor();
  expect(screen.queryByRole("menu")).toBeNull();
  press("Choose the algorithm");
  expect(choices()).toEqual([
    ["Center-to-center", "true"],
    ["Center-to-center improved", "false"],
    ["Orthogonal", "false"],
    ["Over the top", "false"],
  ]);
});

test("choosing an algorithm marks it and lays out the edges in one undo step", () => {
  registerSecondAlgorithm();
  const { page } = showEditor();
  press("Choose the algorithm");
  fireEvent.click(screen.getByRole("menuitemradio", { name: "Over the top" }));
  expect(screen.queryByRole("menu")).toBeNull();
  expect(route(page)).toBe("M50 0 L200 -100 L350 0");
  press("Undo");
  expect(route(page)).toBe(BENT);
  press("Layout Edges");
  expect(route(page)).toBe("M50 0 L200 -100 L350 0");
  press("Choose the algorithm");
  expect(choices()).toEqual([
    ["Center-to-center", "false"],
    ["Center-to-center improved", "false"],
    ["Orthogonal", "false"],
    ["Over the top", "true"],
  ]);
});

test("Escape and a press elsewhere close the list and change nothing", () => {
  const { page } = showEditor();
  press("Choose the algorithm");
  fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
  expect(screen.queryByRole("menu")).toBeNull();
  press("Choose the algorithm");
  fireEvent.pointerDown(document.body);
  expect(screen.queryByRole("menu")).toBeNull();
  expect(route(page)).toBe(BENT);
});

test("an algorithm that fails tells the host, and the diagram stays", () => {
  const remove = registerAlgorithm({
    id: "broken",
    name: "Broken",
    route: () => {
      throw new Error("no way through");
    },
  });
  onTestFinished(remove);
  const { editor, page } = showEditor();
  const errors: unknown[] = [];
  editor.on("error", ({ id, error }) => errors.push([id, error]));
  press("Choose the algorithm");
  fireEvent.click(screen.getByRole("menuitemradio", { name: "Broken" }));
  expect(errors).toEqual([["layout", new Error("no way through")]]);
  expect(route(page)).toBe(BENT);
  expect(button("Undo").disabled).toBe(true);
});
