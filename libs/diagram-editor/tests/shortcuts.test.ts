// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createEditor,
  type Editor,
  type EditorOptions,
} from "../src/controller/create-editor.ts";
import type { Diagram } from "../src/index.ts";
import { registerShortcuts } from "../src/shortcuts/dispatch.ts";
import {
  matchesShortcut,
  parseShortcut,
  shortcutLabel,
} from "../src/shortcuts/parse.ts";
import { shape } from "./support.ts";

const DIAGRAM: Diagram = {
  shapes: [shape("a", [0, 0, 40, 40]), shape("b", [100, 0, 40, 40])],
  edges: [],
};
const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 15_0) AppleWebKit";
const PC = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140";

const keys = (key: string, more: KeyboardEventInit = {}) => ({
  key,
  code: "",
  metaKey: false,
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
  ...more,
});

describe("parse and show (FR-17, FR-18)", () => {
  it("reads the modifiers and the key", () => {
    expect(parseShortcut("Mod+Shift+S")).toEqual({
      key: "s",
      mod: true,
      shift: true,
      alt: false,
      ctrl: false,
    });
    expect(parseShortcut("Hyper+S")).toBeUndefined();
    expect(parseShortcut("Mod+")).toBeUndefined();
  });

  it("shows Cmd on macOS and Ctrl elsewhere", () => {
    expect(shortcutLabel("Mod+Shift+S", true)).toBe("⌘⇧S");
    expect(shortcutLabel("Mod+Shift+S", false)).toBe("Ctrl+Shift+S");
    expect(shortcutLabel("Alt+Mod+Z", true)).toBe("⌥⌘Z");
    expect(shortcutLabel("Mod+Z", false)).toBe("Ctrl+Z");
  });

  it("matches Cmd on macOS and Ctrl elsewhere, with the same Shift and Alt", () => {
    const save = "Mod+S";
    expect(matchesShortcut(keys("s", { metaKey: true }), save, true)).toBe(
      true,
    );
    expect(matchesShortcut(keys("s", { ctrlKey: true }), save, true)).toBe(
      false,
    );
    expect(matchesShortcut(keys("s", { ctrlKey: true }), save, false)).toBe(
      true,
    );
    expect(matchesShortcut(keys("s", { metaKey: true }), save, false)).toBe(
      false,
    );
    const shifted = keys("S", { ctrlKey: true, shiftKey: true });
    expect(matchesShortcut(shifted, save, false)).toBe(false);
    expect(matchesShortcut(shifted, "Mod+Shift+S", false)).toBe(true);
    // Alt changes the character on a Mac; the code still names the key.
    const alt = keys("ß", { metaKey: true, altKey: true, code: "KeyS" });
    expect(matchesShortcut(alt, "Alt+Mod+S", true)).toBe(true);
  });
});

/** An editor in an element of the page, with its shortcuts on. */
function placed(options: EditorOptions = {}) {
  const root = document.createElement("div");
  root.tabIndex = 0;
  document.body.append(root);
  const editor = createEditor({ diagram: DIAGRAM, ...options });
  const off = registerShortcuts({
    contains: (node) => root.contains(node),
    items: () => editor.state().items.active,
    run: (id) => editor.run(id),
  });
  return { root, editor, off };
}

const press = (
  target: EventTarget,
  key: string,
  more: KeyboardEventInit = {},
) => {
  const event = new KeyboardEvent("keydown", {
    key,
    bubbles: true,
    cancelable: true,
    ...more,
  });
  target.dispatchEvent(event);
  return event;
};

const edited = (editor: Editor) => {
  editor.run("select-all");
  editor.run("layout");
  editor.session.edit((d) => ({ ...d, shapes: d.shapes.slice(1) }));
};

const cleanups: (() => void)[] = [];

beforeEach(() => {
  vi.spyOn(navigator, "userAgent", "get").mockReturnValue(MAC);
});

afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

function setUp(options: EditorOptions = {}) {
  const one = placed(options);
  cleanups.push(one.off);
  edited(one.editor);
  return one;
}

describe("built-in shortcuts (AC-13, AC-14)", () => {
  it("undoes and redoes from a host button outside the editor", () => {
    const { editor } = setUp();
    const button = document.createElement("button");
    document.body.append(button);
    const before = editor.diagram();
    const undo = press(button, "z", { metaKey: true });
    expect(undo.defaultPrevented).toBe(true);
    expect(editor.diagram()?.shapes).toHaveLength(2);
    press(button, "z", { metaKey: true, shiftKey: true });
    expect(editor.diagram()).toBe(before);
  });

  it("uses Ctrl outside macOS", () => {
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue(PC);
    const { editor } = setUp();
    press(document.body, "z", { metaKey: true });
    expect(editor.diagram()?.shapes).toHaveLength(1);
    press(document.body, "z", { ctrlKey: true });
    expect(editor.diagram()?.shapes).toHaveLength(2);
  });

  it("toggles the grid and selects all", () => {
    const { editor } = setUp();
    press(document.body, "G", { metaKey: true, shiftKey: true });
    expect(editor.state().grid).toBe(false);
    editor.select([]);
    press(document.body, "a", { metaKey: true });
    expect(editor.selection()).toEqual(["b"]);
  });

  it("leaves keys in a text field, select list or editable element alone", () => {
    const { editor } = setUp();
    const fields = [
      document.createElement("input"),
      document.createElement("textarea"),
      document.createElement("select"),
    ];
    const editable = document.createElement("div");
    editable.setAttribute("contenteditable", "");
    const inner = document.createElement("span");
    editable.append(inner);
    for (const field of [...fields, inner]) {
      document.body.append(field === inner ? editable : field);
      expect(press(field, "z", { metaKey: true }).defaultPrevented).toBe(false);
    }
    expect(editor.diagram()?.shapes).toHaveLength(1);
  });

  it("still works from a checkbox", () => {
    const { editor } = setUp();
    const box = document.createElement("input");
    box.type = "checkbox";
    document.body.append(box);
    press(box, "z", { metaKey: true });
    expect(editor.diagram()?.shapes).toHaveLength(2);
  });
});

describe("host shortcuts (AC-13, AC-14)", () => {
  it("runs a host item on its shortcut", () => {
    const save = vi.fn();
    setUp({
      items: [
        {
          id: "save",
          kind: "button",
          label: "Save",
          shortcut: "Mod+S",
          action: save,
        },
      ],
    });
    expect(press(document.body, "s", { metaKey: true }).defaultPrevented).toBe(
      true,
    );
    expect(save).toHaveBeenCalledOnce();
  });

  it("runs only the host action for a built-in's keys", () => {
    const mine = vi.fn();
    const { editor } = setUp({
      items: [
        {
          id: "mine",
          kind: "button",
          label: "Mine",
          shortcut: "Mod+A",
          action: mine,
        },
      ],
    });
    editor.select([]);
    press(document.body, "a", { metaKey: true });
    expect(mine).toHaveBeenCalledOnce();
    expect(editor.selection()).toEqual([]);
  });

  it("does nothing, and lets the browser have the keys, for a disabled item", () => {
    const save = vi.fn();
    const { editor } = setUp({
      items: [
        {
          id: "save",
          kind: "button",
          label: "Save",
          shortcut: "Mod+S",
          disabled: true,
          action: save,
        },
        {
          id: "mine",
          kind: "button",
          label: "Mine",
          shortcut: "Mod+Z",
          disabled: true,
        },
      ],
    });
    expect(press(document.body, "s", { metaKey: true }).defaultPrevented).toBe(
      false,
    );
    expect(save).not.toHaveBeenCalled();
    press(document.body, "z", { metaKey: true });
    expect(editor.diagram()?.shapes).toHaveLength(1);
  });
});

describe("hidden items (AC-9)", () => {
  it("does not undo when Undo is hidden", () => {
    const { editor } = setUp({ hide: ["undo"] });
    expect(press(document.body, "z", { metaKey: true }).defaultPrevented).toBe(
      false,
    );
    expect(editor.diagram()?.shapes).toHaveLength(1);
  });

  it("lets the browser have the keys of an undo with nothing to undo", () => {
    const { editor, off } = placed();
    cleanups.push(off);
    expect(press(document.body, "z", { metaKey: true }).defaultPrevented).toBe(
      false,
    );
    expect(editor.diagram()).toBe(DIAGRAM);
  });
});

describe("several editors (FR-24, edge case)", () => {
  it("sends a shortcut to the editor last clicked or focused, else the last one added", () => {
    const first = setUp();
    const second = setUp();
    press(document.body, "z", { metaKey: true });
    expect(second.editor.diagram()?.shapes).toHaveLength(2);
    expect(first.editor.diagram()?.shapes).toHaveLength(1);
    first.root.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    press(document.body, "z", { metaKey: true });
    expect(first.editor.diagram()?.shapes).toHaveLength(2);
    second.editor.run("redo");
    second.root.focus();
    press(document.body, "z", { metaKey: true });
    expect(second.editor.diagram()?.shapes).toHaveLength(2);
  });

  it("stops all shortcuts once every editor is gone", () => {
    const { editor, off } = setUp();
    off();
    press(document.body, "z", { metaKey: true });
    expect(editor.diagram()?.shapes).toHaveLength(1);
    const removed = vi.spyOn(document, "removeEventListener");
    const again = placed();
    again.off();
    expect(removed).toHaveBeenCalledWith(
      "keydown",
      expect.any(Function),
      false,
    );
  });

  it("falls back to another editor when the active one is gone", () => {
    const first = setUp();
    const second = setUp();
    second.root.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    second.off();
    press(document.body, "z", { metaKey: true });
    expect(first.editor.diagram()?.shapes).toHaveLength(2);
  });
});
