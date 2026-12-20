// @vitest-environment jsdom
import { registerAlgorithm, type Point } from "@diagram-layout/edge-layouter";
import { cleanup, fireEvent, render, screen } from "@testing-library/preact";
import { afterEach, expect, onTestFinished, test } from "vitest";
import { App } from "../../src/app-shell/app.tsx";
import { bentDiagram, clientWith } from "./support.ts";

afterEach(cleanup);

const showApp = () =>
  render(<App client={clientWith()} sample={bentDiagram} />).container;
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

test("opening lays out nothing; the button does, in one undo step (FR-17, FR-18)", () => {
  const page = showApp();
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

test("the menu lists every algorithm of the library, also one it has never seen (AC-2)", () => {
  registerSecondAlgorithm();
  showApp();
  expect(screen.queryByRole("menu")).toBeNull();
  press("Choose the algorithm");
  expect(choices()).toEqual([
    ["Center-to-center", "true"],
    ["Center-to-center improved", "false"],
    ["Over the top", "false"],
  ]);
});

test("choosing an algorithm marks it and lays out the edges in one undo step (AC-20)", () => {
  registerSecondAlgorithm();
  const page = showApp();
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
    ["Over the top", "true"],
  ]);
});

test("Escape and a press elsewhere close the menu and change nothing", () => {
  const page = showApp();
  press("Choose the algorithm");
  fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
  expect(screen.queryByRole("menu")).toBeNull();
  press("Choose the algorithm");
  fireEvent.pointerDown(document.body);
  expect(screen.queryByRole("menu")).toBeNull();
  expect(route(page)).toBe(BENT);
});

test("an algorithm that fails shows why, and the diagram stays", () => {
  const remove = registerAlgorithm({
    id: "broken",
    name: "Broken",
    route: () => {
      throw new Error("no way through");
    },
  });
  onTestFinished(remove);
  const page = showApp();
  press("Choose the algorithm");
  fireEvent.click(screen.getByRole("menuitemradio", { name: "Broken" }));
  expect(screen.getByRole("alert").textContent).toContain("no way through");
  expect(route(page)).toBe(BENT);
  expect(button("Undo").disabled).toBe(true);
});
