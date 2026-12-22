// The editor's own stylesheet (FR-23). Every rule starts with `.de-editor`, so nothing reaches the rest of the host
// page, and every colour, font and size is read through a `--de-*` property with a default. The stylesheet never sets
// a `--de-*` property itself: a host sets them anywhere above the editor, for example on `:root`.
import { CANVAS_PROPERTIES } from "../view/look.ts";

const CHROME = {
  font: ["font", "14px system-ui, -apple-system, sans-serif"],
  text: ["text", "#0f172a"],
  muted: ["muted", "#64748b"],
  disabled: ["disabled", "#a3b1c2"],
  toolbarBg: ["toolbar-bg", "#ffffff"],
  toolbarBorder: ["toolbar-border", "#e2e8f0"],
  buttonBg: ["button-bg", "#ffffff"],
  buttonBorder: ["button-border", "#e2e8f0"],
  hover: ["hover", "#eff6ff"],
  pressedBorder: ["pressed-border", "#64748b"],
  focus: ["focus", "#2563eb"],
  radius: ["radius", "4px"],
  gap: ["gap", "6px"],
  padding: ["padding", "6px 10px"],
  menuBg: ["menu-bg", "#ffffff"],
  menuBorder: ["menu-border", "#e2e8f0"],
  menuShadow: ["menu-shadow", "0 10px 30px rgb(15 23 42 / 15%)"],
  canvasBg: ["canvas-bg", "#ffffff"],
} as const;

type Name = keyof typeof CHROME;

const v = (name: Name) => {
  const [property, fallback] = CHROME[name];
  return `var(--de-${property}, ${fallback})`;
};

/** Every custom property the editor reads, for the documentation (AC-4) and its test. */
export const THEME_PROPERTIES: readonly string[] = [
  ...Object.values(CHROME).map(([property]) => `--de-${property}`),
  ...CANVAS_PROPERTIES,
];

const R = ".de-editor";

export const STYLES = [
  `${R} { display: flex; flex-direction: column; height: 100%; min-height: 0; font: ${v("font")}; color: ${v("text")}; }`,
  `${R} *, ${R} *::before, ${R} *::after { box-sizing: border-box; }`,
  `${R} .de-pane { position: relative; flex: 1; min-height: 0; overflow: hidden; background: ${v("canvasBg")}; }`,
  `${R} .de-pane > svg { display: block; }`,
  `${R} .de-toolbar, ${R} .de-menubar { display: flex; flex-wrap: wrap; align-items: center; gap: ${v("gap")}; padding: ${v("padding")}; border-bottom: 1px solid ${v("toolbarBorder")}; background: ${v("toolbarBg")}; }`,
  `${R} .de-toolbar button, ${R} .de-toolbar select { font: inherit; color: inherit; padding: 4px 10px; border: 1px solid ${v("buttonBorder")}; border-radius: ${v("radius")}; background: ${v("buttonBg")}; cursor: pointer; }`,
  `${R} .de-toolbar button:hover:enabled { background: ${v("hover")}; }`,
  `${R} .de-toolbar button[aria-pressed="true"] { background: ${v("hover")}; border-color: ${v("pressedBorder")}; }`,
  `${R} button:disabled, ${R} select:disabled, ${R} [aria-disabled="true"] { color: ${v("disabled")}; cursor: default; }`,
  `${R} button:focus-visible, ${R} select:focus-visible { outline: 2px solid ${v("focus")}; outline-offset: 1px; }`,
  `${R} .de-status { color: ${v("muted")}; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }`,
  `${R} .de-toolbar .de-status:first-of-type, ${R} .de-menubar .de-status:first-of-type { margin-left: auto; }`,
  `${R} .de-popup { position: relative; display: inline-flex; }`,
  `${R} .de-split { margin: 0 8px; }`,
  `${R} .de-split > button:first-child { border-radius: ${v("radius")} 0 0 ${v("radius")}; }`,
  `${R} .de-split > button:nth-child(2) { border-left: 0; border-radius: 0 ${v("radius")} ${v("radius")} 0; padding: 4px 7px; }`,
  `${R} .de-menu { position: absolute; top: calc(100% + 4px); left: 0; z-index: 10; min-width: 100%; margin: 0; padding: 4px 0; border: 1px solid ${v("menuBorder")}; border-radius: 6px; background: ${v("menuBg")}; box-shadow: ${v("menuShadow")}; }`,
  `${R} .de-menu .de-menu { top: -5px; left: 100%; }`,
  `${R} .de-menu-entry { position: relative; }`,
  `${R} .de-menu button { display: flex; gap: 24px; justify-content: space-between; width: 100%; padding: 4px 14px 4px 28px; border: 0; border-radius: 0; background: none; font: inherit; color: inherit; text-align: left; white-space: nowrap; cursor: pointer; }`,
  `${R} .de-menu button:hover:enabled, ${R} .de-menu button:focus { background: ${v("hover")}; outline: none; }`,
  `${R} .de-menu button[aria-checked="true"]::before { content: "✓"; position: absolute; left: 10px; }`,
  `${R} .de-menu [role="separator"] { height: 1px; margin: 4px 0; background: ${v("menuBorder")}; }`,
  `${R} .de-menu-group + .de-menu-group { margin-top: 4px; padding-top: 4px; border-top: 1px solid ${v("menuBorder")}; }`,
  `${R} .de-menu-heading { padding: 4px 14px 2px 10px; color: ${v("muted")}; white-space: nowrap; }`,
  `${R} .de-shortcut, ${R} .de-more { color: ${v("muted")}; }`,
  `${R} .de-menubar > .de-popup > button { padding: 4px 8px; border: 0; border-radius: ${v("radius")}; background: none; font: inherit; color: inherit; cursor: pointer; }`,
  `${R} .de-menubar > .de-popup > button[aria-expanded="true"], ${R} .de-menubar > .de-popup > button:hover { background: ${v("hover")}; }`,
  `${R} .de-context { position: absolute; z-index: 20; }`,
  `${R} .de-context > .de-menu { position: static; }`,
].join("\n");
