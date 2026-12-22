// @vitest-environment jsdom
// The button and the options of Layout Nodes in the toolbar and the menu bar (spec 0007, AC-1, AC-4, AC-15).
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/preact";
import { afterEach, expect, test, vi } from "vitest";
import {
  createEditor,
  Editor,
  type Diagram,
  type EditorOptions,
} from "../src/index.ts";
import { shape } from "./support.ts";

const DIAGRAM: Diagram = {
  shapes: [shape("a", [0, 0, 40, 40])],
  edges: [],
};

afterEach(cleanup);

function show(options: EditorOptions = {}) {
  const nodeLayouter = vi.fn(() => new Promise<never>(() => undefined));
  const editor = createEditor({ diagram: DIAGRAM, nodeLayouter, ...options });
  render(<Editor editor={editor} />);
  return { editor, nodeLayouter };
}

const button = (name: string) =>
  screen.getByRole<HTMLButtonElement>("button", { name });
const openOptions = () => {
  fireEvent.click(button("Layout Nodes: options"));
  return screen.getByRole("menu", { name: "Layout Nodes: options" });
};
const checkedIn = (menu: HTMLElement) =>
  within(menu)
    .getAllByRole("group")
    .map((group) => [
      group.getAttribute("aria-label"),
      within(group).getByRole("menuitemradio", { checked: true }).textContent,
    ]);

test("the button and its ▾ are before Layout Edges", () => {
  show();
  const names = [...screen.getByRole("toolbar").querySelectorAll("button")].map(
    (one) => one.getAttribute("aria-label") ?? one.textContent,
  );
  expect(names.slice(0, 3)).toEqual([
    "Layout Nodes",
    "Layout Nodes: options",
    "Layout Edges",
  ]);
});

test("without shapes the button is disabled", () => {
  show({ diagram: { shapes: [], edges: [] } });
  expect(button("Layout Nodes").disabled).toBe(true);
});

test("the four groups show the defaults; a choice is checked, keeps the menu open and lays nothing out", () => {
  const { editor, nodeLayouter } = show();
  const menu = openOptions();
  expect(checkedIn(menu)).toEqual([
    ["Direction", "Automatic"],
    ["Edges", "Right-angled, rounded bends"],
    ["Frame content", "Do not change"],
    ["Grid content", "Do not change"],
  ]);
  const frames = within(menu).getByRole("group", { name: "Frame content" });
  fireEvent.click(
    within(frames).getByRole("menuitemradio", { name: "Re-layout" }),
  );
  expect(checkedIn(screen.getByRole("menu"))[2]).toEqual([
    "Frame content",
    "Re-layout",
  ]);
  expect(checkedIn(screen.getByRole("menu"))[3]?.[1]).toBe("Do not change");
  expect(nodeLayouter).not.toHaveBeenCalled();
  expect(editor.diagram()).toBe(DIAGRAM);

  fireEvent.click(button("Layout Nodes"));
  expect(nodeLayouter).toHaveBeenCalledOnce();
  expect(screen.queryByRole("menu")).toBeNull();
});

test("the arrow keys reach the entries of every group", () => {
  show();
  const menu = openOptions();
  const entries = within(menu).getAllByRole("menuitemradio");
  expect(document.activeElement).toBe(entries[0]);
  for (const entry of entries.slice(1)) {
    fireEvent.keyDown(document.activeElement ?? menu, { key: "ArrowDown" });
    expect(document.activeElement).toBe(entry);
  }
});

test("a hidden option is not in the menu", () => {
  show({ hide: ["layout-nodes-grids"] });
  expect(within(openOptions()).getAllByRole("group")).toHaveLength(3);
});

test("the menu bar has the item and its options in the Layout menu", () => {
  const { editor, nodeLayouter } = show({ chrome: "menubar" });
  const open = () => {
    fireEvent.click(screen.getByRole("menuitem", { name: "Layout" }));
    return screen.getByRole("menu", { name: "Layout" });
  };
  const entries = [...open().querySelectorAll("button > span:first-child")];
  expect(entries.slice(0, 5).map(({ textContent }) => textContent)).toEqual([
    "Layout Nodes",
    "Direction",
    "Edges",
    "Frame content",
    "Grid content",
  ]);
  fireEvent.click(screen.getByRole("menuitem", { name: /^Direction/ }));
  fireEvent.click(screen.getByRole("menuitemradio", { name: "Up" }));
  expect(nodeLayouter).not.toHaveBeenCalled();
  const direction = editor
    .state()
    .items.active.find(({ id }) => id === "layout-nodes-direction");
  expect(direction?.value).toBe("up");
  open();
  fireEvent.click(screen.getByRole("menuitem", { name: "Layout Nodes" }));
  expect(nodeLayouter).toHaveBeenCalledOnce();
});

test("without a layouter nothing of it is shown", () => {
  const editor = createEditor({ diagram: DIAGRAM });
  render(<Editor editor={editor} />);
  expect(screen.queryByRole("button", { name: /Layout Nodes/ })).toBeNull();
  const ids = editor.state().items.active.map(({ id }) => id);
  expect(ids.filter((id) => id.startsWith("layout-nodes"))).toEqual([]);
});
