// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/preact";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "../../src/app-shell/app.tsx";
import { useGridChoice } from "../../src/app-shell/use-grid-choice.ts";
import { bentDiagram, clientWith } from "./support.ts";

const KEY = "layout-tester.grid";

/** True when something on the page took Cmd+Shift+G over. */
const isShortcutTaken = (target: Element = document.body) =>
  !fireEvent.keyDown(target, { key: "G", shiftKey: true, metaKey: true });

/** Unmounts; Preact 11 removes effect listeners asynchronously, so wait for that. */
const unmount = async () => {
  cleanup();
  await waitFor(() => {
    expect(isShortcutTaken()).toBe(false);
  });
};

afterEach(async () => {
  await unmount();
  vi.restoreAllMocks();
  localStorage.clear();
  document.body.innerHTML = "";
});

/** Shows the hook's state and offers its toggle as a button. */
function Probe() {
  const { shown, toggle } = useGridChoice();
  return (
    <button type="button" data-shown={String(shown)} onClick={toggle}>
      probe
    </button>
  );
}

const renderProbe = () => {
  const { container } = render(<Probe />);
  return () => container.querySelector("button")?.getAttribute("data-shown");
};

describe("storage (AC-5, AC-7)", () => {
  it("shows the grid when nothing is stored", () => {
    expect(renderProbe()()).toBe("true");
  });

  it("hides the grid when 'hidden' is stored", () => {
    localStorage.setItem(KEY, "hidden");
    expect(renderProbe()()).toBe("false");
  });

  it("shows the grid when 'shown' or an unknown value is stored", () => {
    localStorage.setItem(KEY, "shown");
    expect(renderProbe()()).toBe("true");
    cleanup();
    localStorage.setItem(KEY, "banana");
    expect(renderProbe()()).toBe("true");
  });

  it("stores every toggle", () => {
    const shown = renderProbe();
    fireEvent.click(document.querySelector("button") as HTMLButtonElement);
    expect(shown()).toBe("false");
    expect(localStorage.getItem(KEY)).toBe("hidden");
    fireEvent.click(document.querySelector("button") as HTMLButtonElement);
    expect(shown()).toBe("true");
    expect(localStorage.getItem(KEY)).toBe("shown");
  });

  it("still toggles when storage throws, and is shown again after a reload", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("denied");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("denied");
    });
    const shown = renderProbe();
    expect(shown()).toBe("true");
    expect(() => {
      fireEvent.click(document.querySelector("button") as HTMLButtonElement);
    }).not.toThrow();
    expect(shown()).toBe("false");
    cleanup();
    expect(renderProbe()()).toBe("true");
  });
});

describe("shortcut (AC-4)", () => {
  /** Presses the keys; true when the tester took them over. */
  const press = (target: Element, init: KeyboardEventInit = {}) =>
    !fireEvent.keyDown(target, { key: "G", shiftKey: true, ...init });

  it.each([{ metaKey: true }, { ctrlKey: true }])(
    "%o + Shift+G toggles and takes the key over",
    (modifier) => {
      const shown = renderProbe();
      const isTaken = press(document.body, modifier);
      expect(shown()).toBe("false");
      expect(isTaken).toBe(true);
      press(document.body, modifier);
      expect(shown()).toBe("true");
    },
  );

  it("ignores G without the command key or without Shift", () => {
    const shown = renderProbe();
    press(document.body);
    press(document.body, { metaKey: true, shiftKey: false, key: "g" });
    expect(shown()).toBe("true");
  });

  it("ignores the keys while the user types in a text field", () => {
    const shown = renderProbe();
    const input = document.createElement("input");
    const textarea = document.createElement("textarea");
    const select = document.createElement("select");
    const editable = document.createElement("div");
    editable.setAttribute("contenteditable", "true");
    document.body.append(input, textarea, select, editable);
    for (const target of [input, textarea, select, editable])
      expect(press(target, { metaKey: true })).toBe(false);
    expect(shown()).toBe("true");
  });

  it("ignores a repeated key while the keys are held", () => {
    const shown = renderProbe();
    press(document.body, { ctrlKey: true });
    press(document.body, { ctrlKey: true, repeat: true });
    expect(shown()).toBe("false");
  });

  it("stops listening when unmounted", async () => {
    renderProbe();
    expect(isShortcutTaken()).toBe(true);
    await unmount();
  });
});

describe("Grid button (AC-3, AC-4, AC-6)", () => {
  const gridButton = () => screen.getByRole("button", { name: "Grid" });
  const isPressed = () => gridButton().getAttribute("aria-pressed");
  const hasLines = (page: Element) => page.querySelector("pattern") !== null;

  it("hides and shows the grid lines and says whether it is pressed", () => {
    const { container } = render(
      <App client={clientWith()} sample={bentDiagram} />,
    );
    expect(isPressed()).toBe("true");
    expect(hasLines(container)).toBe(true);
    fireEvent.click(gridButton());
    expect(isPressed()).toBe("false");
    expect(hasLines(container)).toBe(false);
    fireEvent.click(gridButton());
    expect(isPressed()).toBe("true");
    expect(hasLines(container)).toBe(true);
  });

  it("is enabled and toggles with no diagram open", () => {
    render(<App client={clientWith()} />);
    expect(gridButton().hasAttribute("disabled")).toBe(false);
    fireEvent.click(gridButton());
    expect(isPressed()).toBe("false");
  });

  it("names the shortcut in its tooltip, and the shortcut toggles it", () => {
    render(<App client={clientWith()} sample={bentDiagram} />);
    expect(gridButton().title).toContain("Cmd/Ctrl+Shift+G");
    expect(isShortcutTaken()).toBe(true);
    expect(isPressed()).toBe("false");
  });

  it("changes nothing else and is not an undo step", () => {
    const { container } = render(
      <App client={clientWith()} sample={bentDiagram} />,
    );
    const shapeB = () => container.querySelector('.shape[data-id="b"]');
    const positionOfB = () =>
      shapeB()?.querySelector("rect")?.getAttribute("x");
    const original = positionOfB();
    fireEvent.pointerDown(shapeB() as Element, { button: 0 });
    fireEvent.pointerUp(window);
    fireEvent.click(screen.getByRole("button", { name: "Zoom in" }));
    const editor = container.querySelector(".diagram-editor") as Element;
    fireEvent.keyDown(editor, { key: "ArrowRight" });
    const viewport = () => container.querySelector(".viewport")?.outerHTML;
    const before = viewport();
    expect(positionOfB()).not.toBe(original);
    expect(shapeB()?.querySelector(".selection-outline")).not.toBeNull();

    fireEvent.click(gridButton());
    expect(viewport()).toBe(before);

    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(positionOfB()).toBe(original);
    expect(isPressed()).toBe("false");
    expect(hasLines(container)).toBe(false);
  });
});
