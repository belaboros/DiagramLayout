// A host page without Preact in its own code (AC-5): `mount` for each `[data-editor]` element, with host items, a
// File menu, context menu items and a log of the events. `?chrome=menubar` shows a menu bar, `?bare` no editor.
import {
  mount,
  type Chrome,
  type EditorOptions,
  type ItemContext,
  type MountedEditor,
} from "@diagram-layout/diagram-editor";
import { diagram } from "./diagram.ts";

/** One line of the log: an event of the editor, or an action of a host item. */
interface Entry {
  editor: string;
  name: string;
  detail: unknown;
}

declare global {
  interface Window {
    editors: Record<string, MountedEditor>;
    log: Entry[];
  }
}

const params = new URLSearchParams(location.search);
window.editors = {};
window.log = [];

const record = (editor: string, name: string, detail: unknown) => {
  window.log.push({ editor, name, detail });
};

function optionsFor(name: string): EditorOptions {
  const act = (id: string) => (context: ItemContext) => {
    record(name, "action", { id, context });
  };
  return {
    diagram,
    chrome: (params.get("chrome") ?? "toolbar") as Chrome,
    menus: [{ id: "file", label: "File" }],
    items: [
      {
        id: "open",
        kind: "button",
        label: "Open…",
        place: "start",
        menu: "file",
        action: act("open"),
      },
      {
        id: "save",
        kind: "button",
        label: "Save…",
        shortcut: "Mod+S",
        menu: "file",
        action: act("save"),
      },
      { id: "file-name", kind: "status", label: "diagram.json" },
    ],
    contextMenu: {
      shape: [
        { id: "info", kind: "button", label: "Info", action: act("info") },
      ],
      canvas: [
        { id: "add", kind: "button", label: "Add here", action: act("add") },
      ],
    },
  };
}

function show(element: HTMLElement) {
  const name = element.dataset["editor"] ?? "";
  const editor = mount(element, optionsFor(name));
  for (const event of ["change", "selection", "view", "command"] as const)
    editor.on(event, (detail) => {
      record(name, event, detail);
    });
  window.editors[name] = editor;
}

if (!params.has("bare"))
  for (const element of document.querySelectorAll<HTMLElement>("[data-editor]"))
    show(element);
