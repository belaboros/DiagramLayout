// The embedding guide of the package, as npm shows it (spec 0003, AC-4, FR-6). `npm run check:release`
// type-checks its examples. edge-layouter's README has its own test.
/// <reference types="vite/client" />
import { describe, expect, it } from "vitest";
import type {
  EditorEvents,
  ItemKind,
  MountedEditor,
} from "@diagram-layout/diagram-editor";
import { THEME_PROPERTIES } from "../src/chrome/styles.ts";
import { BUILT_IN_IDS, BUILT_IN_MENU_IDS } from "../src/items/built-ins.ts";
import { LAYOUT_NODES_IDS } from "../src/items/layout-nodes.ts";
import editorReadme from "../README.md?raw";

// `satisfies` makes the type check fail when a kind, command or event is added and not listed here.
const KINDS = {
  button: true,
  toggle: true,
  dropdown: true,
  picker: true,
  status: true,
} satisfies Record<ItemKind, true>;

const COMMANDS = {
  setOptions: true,
  open: true,
  diagram: true,
  selection: true,
  select: true,
  centreOn: true,
  run: true,
  markSaved: true,
  on: true,
  destroy: true,
  state: true,
  subscribe: true,
  session: true,
  setViewport: true,
  setPane: true,
} satisfies Record<keyof MountedEditor, true>;

const EVENTS = {
  change: true,
  selection: true,
  view: true,
  command: true,
  error: true,
} satisfies Record<keyof EditorEvents, true>;

const OPTIONS = [
  "diagram",
  "chrome",
  "hide",
  "items",
  "menus",
  "contextMenu",
  "grid",
  "algorithm",
  "svgFileName",
  "nodeLayouter",
];

describe("diagram-editor README", () => {
  const text = editorReadme;
  /** In code quotes, alone or called: `name` or `name(…)`. */
  const named = (name: string) =>
    text.includes(`\`${name}\``) || text.includes(`\`${name}(`);

  it("has an install command and examples for Preact and for mount", () => {
    expect(text).toContain("npm install @diagram-layout/diagram-editor");
    expect(text).toContain("```tsx\n");
    expect(text).toMatch(/```ts\n[^`]*mount\(/);
  });

  it.each([
    ["built-in item", BUILT_IN_IDS],
    ["item of Layout Nodes", LAYOUT_NODES_IDS],
    ["built-in menu", BUILT_IN_MENU_IDS],
    ["item kind", Object.keys(KINDS)],
    ["command", Object.keys(COMMANDS)],
    ["event", Object.keys(EVENTS)],
    ["option", OPTIONS],
    ["CSS custom property", THEME_PROPERTIES],
  ])("names every %s", (_, names) => {
    expect(names.filter((name) => !named(name))).toEqual([]);
  });

  it("tells hosts that the ids file and export-svg are taken, and the svg field (spec 0006)", () => {
    expect(text).toMatch(/`file` and `export-svg` are taken/);
    expect(text).toContain("`{ id, ok, detail?, svg? }`");
    expect(text).not.toContain('menus: [{ id: "file"');
  });

  it("names the classes a host may rely on", () => {
    for (const name of [".de-editor", ".de-toolbar", ".de-pane"])
      expect(named(name)).toBe(true);
  });
});
