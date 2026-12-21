// @vitest-environment jsdom
// The tester remembers the editor's grid choice in local storage (spec 0003, FR-25). The Grid button and
// Cmd/Ctrl+Shift+G are the library's; their own tests are in libs/diagram-editor.
import { cleanup, fireEvent, render, screen } from "@testing-library/preact";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "../../src/app-shell/app.tsx";
import { bentDiagram, clientWith, MOD } from "./support.ts";

const KEY = "layout-tester.grid";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

const showApp = () =>
  render(<App client={clientWith()} sample={bentDiagram} />).container;
const gridButton = () => screen.getByRole("button", { name: "Grid" });
const isPressed = () => gridButton().getAttribute("aria-pressed");
const hasLines = (page: Element) => page.querySelector("pattern") !== null;
const toggle = () => {
  fireEvent.click(gridButton());
};

describe("storage (AC-5, AC-7)", () => {
  it("shows the grid when nothing is stored", () => {
    expect(hasLines(showApp())).toBe(true);
    expect(isPressed()).toBe("true");
  });

  it("hides the grid when 'hidden' is stored", () => {
    localStorage.setItem(KEY, "hidden");
    expect(hasLines(showApp())).toBe(false);
    expect(isPressed()).toBe("false");
  });

  it("shows the grid when 'shown' or an unknown value is stored", () => {
    localStorage.setItem(KEY, "shown");
    showApp();
    expect(isPressed()).toBe("true");
    cleanup();
    localStorage.setItem(KEY, "banana");
    showApp();
    expect(isPressed()).toBe("true");
  });

  it("stores every toggle, by the button and by the shortcut", () => {
    showApp();
    toggle();
    expect(localStorage.getItem(KEY)).toBe("hidden");
    toggle();
    expect(localStorage.getItem(KEY)).toBe("shown");
    fireEvent.keyDown(document.body, { key: "G", shiftKey: true, ...MOD });
    expect(isPressed()).toBe("false");
    expect(localStorage.getItem(KEY)).toBe("hidden");
  });

  it("stores nothing when only the view changes", () => {
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    showApp();
    fireEvent.click(screen.getByRole("button", { name: "Zoom in" }));
    fireEvent.click(screen.getByRole("button", { name: "Fit" }));
    expect(setItem).not.toHaveBeenCalled();
  });

  it("still toggles when storage throws, and is shown again after a reload", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("denied");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("denied");
    });
    const page = showApp();
    expect(isPressed()).toBe("true");
    expect(toggle).not.toThrow();
    expect(hasLines(page)).toBe(false);
    cleanup();
    showApp();
    expect(isPressed()).toBe("true");
  });
});

describe("Grid button (AC-3, AC-6)", () => {
  it("is enabled and toggles with no diagram open", () => {
    render(<App client={clientWith()} />);
    expect(gridButton().hasAttribute("disabled")).toBe(false);
    toggle();
    expect(isPressed()).toBe("false");
  });

  it("changes nothing else and is not an undo step", () => {
    const page = showApp();
    const shapeB = () => page.querySelector('.shape[data-id="b"]');
    const positionOfB = () =>
      shapeB()?.querySelector("rect")?.getAttribute("x");
    const original = positionOfB();
    fireEvent.pointerDown(shapeB() as Element, { button: 0 });
    fireEvent.pointerUp(window);
    fireEvent.click(screen.getByRole("button", { name: "Zoom in" }));
    const editor = page.querySelector(".diagram-editor") as Element;
    fireEvent.keyDown(editor, { key: "ArrowRight" });
    const viewport = () => page.querySelector(".viewport")?.outerHTML;
    const before = viewport();
    expect(positionOfB()).not.toBe(original);

    toggle();
    expect(viewport()).toBe(before);

    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(positionOfB()).toBe(original);
    expect(isPressed()).toBe("false");
    expect(hasLines(page)).toBe(false);
  });
});
