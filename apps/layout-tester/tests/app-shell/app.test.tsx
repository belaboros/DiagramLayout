// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/preact";
import { toDrawio } from "@diagram-layout/diagram-editor";
import { registerAlgorithm } from "@diagram-layout/edge-layouter";
import { afterEach, expect, onTestFinished, test, vi } from "vitest";
import type { ListResponse } from "../../src/api-contract/index.ts";
import { App } from "../../src/app-shell/app.tsx";
import { commandMessages, errorMessage } from "../../src/app-shell/copy.ts";
import { edge, model, pagesFile, vertex } from "../drawio-import/support.ts";
import { bentDiagram, clientWith, MOD } from "./support.ts";

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(navigator, "clipboard");
});

const FOLDERS: Record<string, ListResponse["entries"]> = {
  "": [
    { name: "sub", kind: "folder" },
    { name: "a.drawio", kind: "drawio" },
  ],
  sub: [{ name: "b.xml", kind: "drawio" }],
};
const list = (folder: string) =>
  Promise.resolve({ folder, entries: FOLDERS[folder] ?? [] });

const isDisabled = (name: string) =>
  screen.getByRole<HTMLButtonElement>("button", { name }).disabled;

test("without a diagram the file browser is open and the other buttons are off", async () => {
  render(<App client={clientWith({ list })} />);
  expect(await screen.findByText("diagrams/")).toBeTruthy();
  for (const name of ["Layout Edges", "Undo", "Redo", "Fit", "Zoom in"])
    expect(isDisabled(name)).toBe(true);
});

test("the toolbar shows Open…, the editor's items and the file name, in this order (AC-20)", () => {
  render(<App client={clientWith()} sample={bentDiagram} />);
  const toolbar = screen.getByRole("toolbar");
  const items = toolbar.querySelectorAll(
    ":scope > button, :scope > .de-popup > button:first-child, :scope > .file-name",
  );
  const names = Array.from(
    items,
    (item) => item.getAttribute("aria-label") ?? item.textContent.trim(),
  );
  expect(names).toEqual([
    "Open…",
    "Layout Nodes",
    "Layout Edges",
    "Undo",
    "Redo",
    "Fit",
    "Zoom out",
    "Zoom in",
    "Grid",
    "Copy for Draw.io",
    "Export SVG",
    "Sample",
  ]);
});

test("the list of algorithms has Orthogonal as the third (spec 0008, AC-1)", () => {
  render(<App client={clientWith()} sample={bentDiagram} />);
  fireEvent.click(screen.getByRole("button", { name: "Choose the algorithm" }));
  const entries = screen
    .getAllByRole("menuitemradio")
    .map((item) => [item.textContent, item.getAttribute("aria-checked")]);
  expect(entries).toEqual([
    ["Center-to-center", "true"],
    ["Center-to-center improved", "false"],
    ["Orthogonal", "false"],
  ]);
});

test("a layout that fails shows why, and a successful one clears the messages", () => {
  const remove = registerAlgorithm({
    id: "broken",
    name: "Broken",
    route: () => {
      throw new Error("no way through");
    },
  });
  onTestFinished(remove);
  render(<App client={clientWith()} sample={bentDiagram} />);
  fireEvent.click(screen.getByRole("button", { name: "Choose the algorithm" }));
  fireEvent.click(screen.getByRole("menuitemradio", { name: "Broken" }));
  expect(screen.getByRole("alert").textContent).toContain(
    "The layout failed: no way through",
  );
  expect(isDisabled("Undo")).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Choose the algorithm" }));
  fireEvent.click(
    screen.getByRole("menuitemradio", { name: "Center-to-center" }),
  );
  expect(screen.queryByRole("alert")).toBeNull();
  expect(isDisabled("Undo")).toBe(false);
});

test("the file browser goes into folders and back, and never above the start folder", async () => {
  render(<App client={clientWith({ list })} />);
  fireEvent.click(await screen.findByRole("button", { name: "sub/" }));
  expect(await screen.findByRole("button", { name: "b.xml" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "../" }));
  expect(await screen.findByRole("button", { name: "a.drawio" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "../" })).toBeNull();
});

test("a file that can't be opened gives a message, and the open diagram stays (AC-16)", async () => {
  const file = () => Promise.reject(new Error("Not found"));
  const { container } = render(
    <App client={clientWith({ list, file })} sample={bentDiagram} />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Open…" }));
  fireEvent.click(await screen.findByRole("button", { name: "a.drawio" }));
  expect((await screen.findByRole("alert")).textContent).toContain(
    "a.drawio can't be opened: Not found",
  );
  expect(container.querySelectorAll(".shape")).toHaveLength(2);
  fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
  expect(screen.queryByRole("alert")).toBeNull();
});

test("a server that doesn't answer is reported", async () => {
  const failing = () => Promise.reject(new Error("Failed to fetch"));
  render(<App client={clientWith({ session: failing, list: failing })} />);
  expect((await screen.findByRole("alert")).textContent).toContain(
    "Failed to fetch",
  );
});

test("Cmd/Ctrl+Z and Shift undo and redo", () => {
  const { container } = render(
    <App client={clientWith()} sample={bentDiagram} />,
  );
  const points = () =>
    container.querySelector('[data-id="a-b"] .route')?.getAttribute("d");
  const before = points();
  fireEvent.click(screen.getByRole("button", { name: "Layout Edges" }));
  const after = points();
  expect(after).not.toBe(before);
  fireEvent.keyDown(document.body, { key: "z", ...MOD });
  expect(points()).toBe(before);
  fireEvent.keyDown(document.body, { key: "Z", shiftKey: true, ...MOD });
  expect(points()).toBe(after);
  fireEvent.keyDown(document.body, { key: "z" });
  expect(points()).toBe(after);
});

const shapeIds = (page: Element) =>
  Array.from(page.querySelectorAll(".shape"), (one) =>
    one.getAttribute("data-id"),
  );
const paste = (plain: string, html = "") => {
  const types: Record<string, string> = {
    "text/plain": plain,
    "text/html": html,
  };
  const getData = (type: string) => types[type] ?? "";
  fireEvent.paste(document.body, { clipboardData: { getData } });
};
const onePage = (id: string) => model(vertex(id));
const twoPages = pagesFile([
  ["First", onePage("p1")],
  ["Second", onePage("p2")],
]);
const serve = (text: string) => ({
  list,
  file: (path: string) =>
    Promise.resolve({ kind: "drawio" as const, path, text }),
});

test("a draw.io file is opened, and loose edges are reported (AC-15)", async () => {
  const text = model(vertex("a") + edge("loose", "a -"));
  const { container } = render(<App client={clientWith(serve(text))} />);
  fireEvent.click(await screen.findByRole("button", { name: "a.drawio" }));
  expect((await screen.findByRole("alert")).textContent).toContain(
    "1 edge was left out",
  );
  expect(shapeIds(container)).toEqual(["a"]);
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getByText("a.drawio")).toBeTruthy();
});

test("of a file with more pages the user chooses one, or none (AC-13)", async () => {
  const { container } = render(
    <App client={clientWith(serve(twoPages))} sample={bentDiagram} />,
  );
  const openFile = async () => {
    if (!screen.queryByRole("dialog", { name: "Open a diagram" }))
      fireEvent.click(screen.getByRole("button", { name: "Open…" }));
    fireEvent.click(await screen.findByRole("button", { name: "a.drawio" }));
    await screen.findByRole("dialog", { name: "Choose a page" });
  };
  await openFile();
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  await waitFor(() => {
    expect(screen.queryByRole("dialog", { name: "Choose a page" })).toBeNull();
  });
  expect(shapeIds(container)).toEqual(["a", "b"]);
  expect(screen.queryByRole("alert")).toBeNull();
  await openFile();
  fireEvent.click(screen.getByRole("button", { name: "Second" }));
  expect(await screen.findByText("a.drawio · Second")).toBeTruthy();
  expect(shapeIds(container)).toEqual(["p2"]);
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("pasting replaces the diagram and closes the file browser (AC-14)", async () => {
  const { container } = render(<App client={clientWith({ list })} />);
  paste(encodeURIComponent(onePage("x")));
  await waitFor(() => {
    expect(shapeIds(container)).toEqual(["x"]);
  });
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getByText("Pasted diagram")).toBeTruthy();
  paste("", `<p>${encodeURIComponent(onePage("y"))}</p>`);
  await waitFor(() => {
    expect(shapeIds(container)).toEqual(["y"]);
  });
});

test("a paste during the choice of a page ends the choice", async () => {
  const { container } = render(<App client={clientWith({ list })} />);
  paste(twoPages);
  await screen.findByRole("dialog", { name: "Choose a page" });
  paste(onePage("x"));
  await waitFor(() => {
    expect(shapeIds(container)).toEqual(["x"]);
  });
  expect(screen.queryByRole("dialog")).toBeNull();
});

test.each([
  ["Ordinary text", "The pasted text can't be shown: This isn't a draw.io"],
  ["", "The clipboard holds no text"],
])(
  "pasting %j gives a message, and the diagram and its history stay (AC-16)",
  async (text, message) => {
    const { container } = render(
      <App client={clientWith()} sample={bentDiagram} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Layout Edges" }));
    paste(text);
    expect((await screen.findByRole("alert")).textContent).toContain(message);
    expect(shapeIds(container)).toEqual(["a", "b"]);
    expect(isDisabled("Undo")).toBe(false);
  },
);

/** Takes the place of the clipboard, which jsdom doesn't have. */
function clipboardWith(writeText: (text: string) => Promise<void>) {
  const write = vi.fn(writeText);
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText: write },
  });
  return write;
}
const copy = () => {
  fireEvent.click(screen.getByRole("button", { name: "Copy for Draw.io" }));
};
const press = (element: Element | null) => {
  if (!element) throw new Error("Nothing to press");
  fireEvent.pointerDown(element, { button: 0 });
  fireEvent.pointerUp(window);
};

test("without a selection the whole diagram is copied, and a message counts it (AC-28)", async () => {
  const write = clipboardWith(() => Promise.resolve());
  render(<App client={clientWith()} sample={bentDiagram} />);
  copy();
  expect((await screen.findByRole("status")).textContent).toContain(
    "Copied 2 shapes and 1 edge for Draw.io",
  );
  expect(write).toHaveBeenCalledExactlyOnceWith(toDrawio(bentDiagram).xml);
  expect(isDisabled("Undo")).toBe(true);
});

test("selected shapes are copied without the others (AC-28)", async () => {
  const write = clipboardWith(() => Promise.resolve());
  const { container } = render(
    <App client={clientWith()} sample={bentDiagram} />,
  );
  press(container.querySelector('.shape[data-id="b"]'));
  copy();
  expect((await screen.findByRole("status")).textContent).toContain(
    "Copied 1 shape and 0 edges for Draw.io",
  );
  expect(write).toHaveBeenCalledExactlyOnceWith(
    toDrawio(bentDiagram, ["b"]).xml,
  );
});

test("an edge alone and an empty diagram are not copied, and a message says why; with no diagram Copy is off (AC-28)", async () => {
  const write = clipboardWith(() => Promise.resolve());
  const { container } = render(
    <App client={clientWith()} sample={bentDiagram} />,
  );
  press(container.querySelector('[data-id="a-b"] .edge-band'));
  copy();
  const text = async () => (await screen.findByRole("alert")).textContent;
  expect(await text()).toContain("An edge can't be copied on its own");
  cleanup();
  render(<App client={clientWith({ list })} />);
  expect(isDisabled("Copy for Draw.io")).toBe(true);
  cleanup();
  render(<App client={clientWith()} sample={{ shapes: [], edges: [] }} />);
  copy();
  expect(await text()).toContain("the diagram is empty");
  expect(write).not.toHaveBeenCalled();
});

test("a clipboard that refuses the copy is reported", async () => {
  clipboardWith(() => Promise.reject(new Error("Not allowed")));
  render(<App client={clientWith()} sample={bentDiagram} />);
  copy();
  expect((await screen.findByRole("alert")).textContent).toContain(
    "The diagram can't be copied: Not allowed",
  );
});

test("a successful export shows no message (AC-11)", () => {
  expect(
    commandMessages({
      id: "export-svg",
      ok: true,
      svg: { text: "<svg/>", fileName: "tree.svg" },
    }),
  ).toBeUndefined();
});

test("a node layout that fails says why, and a successful one clears the messages (spec 0007)", () => {
  const error = new Error("no way through");
  expect(errorMessage({ id: "layout-nodes", error }).text).toBe(
    "The nodes can't be laid out: no way through",
  );
  expect(commandMessages({ id: "layout-nodes", ok: true })).toEqual([]);
  expect(commandMessages({ id: "layout-nodes", ok: false })).toBeUndefined();
});
