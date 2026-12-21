// Shortcuts written once for both systems (FR-17, FR-18): "Mod+Shift+S" is Cmd+Shift+S on macOS and
// Ctrl+Shift+S elsewhere.

export interface Shortcut {
  /** In lower case, as `KeyboardEvent.key` gives it without Shift. */
  key: string;
  /** Cmd on macOS, Ctrl elsewhere. */
  mod: boolean;
  shift: boolean;
  alt: boolean;
  /** Ctrl on macOS too. */
  ctrl: boolean;
}

type Modifier = "mod" | "shift" | "alt" | "ctrl";

const MODIFIERS: ReadonlyMap<string, Modifier> = new Map([
  ["mod", "mod"],
  ["shift", "shift"],
  ["alt", "alt"],
  ["ctrl", "ctrl"],
]);

/** The shortcut, or undefined if the text names an unknown modifier or no key. */
export function parseShortcut(text: string): Shortcut | undefined {
  const parts = text.split("+");
  const key = parts.pop()?.toLowerCase() ?? "";
  const shortcut: Shortcut = {
    key,
    mod: false,
    shift: false,
    alt: false,
    ctrl: false,
  };
  for (const part of parts) {
    const modifier = MODIFIERS.get(part.toLowerCase());
    if (!modifier) return undefined;
    shortcut[modifier] = true;
  }
  return key === "" ? undefined : shortcut;
}

const keyText = (key: string) => (key.length === 1 ? key.toUpperCase() : key);

/** The marks or names of the modifiers that are pressed, in the order they are shown. */
const MAC_MARKS: readonly [Modifier, string][] = [
  ["ctrl", "⌃"],
  ["alt", "⌥"],
  ["mod", "⌘"],
  ["shift", "⇧"],
];
const NAMES: readonly [Modifier, string][] = [
  ["ctrl", "Ctrl"],
  ["mod", "Ctrl"],
  ["alt", "Alt"],
  ["shift", "Shift"],
];

/** "⌘⇧S" on macOS (the plan's form: Cmd before Shift); "Ctrl+Shift+S" elsewhere. An invalid text as it is. */
export function shortcutLabel(text: string, mac: boolean): string {
  const shortcut = parseShortcut(text);
  if (!shortcut) return text;
  const pressed = (table: readonly [Modifier, string][]) => [
    ...new Set(
      table.filter(([modifier]) => shortcut[modifier]).map(([, mark]) => mark),
    ),
  ];
  const key = keyText(shortcut.key);
  if (mac) return pressed(MAC_MARKS).join("") + key;
  return [...pressed(NAMES), key].join("+");
}

export type KeyLike = Pick<
  KeyboardEvent,
  "key" | "code" | "metaKey" | "ctrlKey" | "shiftKey" | "altKey"
>;

/** The key itself, or for a letter or digit its code: Alt changes the character on a Mac. */
function isKey(event: KeyLike, key: string): boolean {
  if (event.key.toLowerCase() === key) return true;
  if (!/^[a-z0-9]$/.test(key)) return false;
  const code = /\d/.test(key) ? `Digit${key}` : `Key${key.toUpperCase()}`;
  return event.code === code;
}

export function matchesShortcut(
  event: KeyLike,
  text: string,
  mac: boolean,
): boolean {
  const shortcut = parseShortcut(text);
  if (!shortcut) return false;
  const { key, mod, shift, alt, ctrl } = shortcut;
  const meta = mac && mod;
  const control = mac ? ctrl : mod || ctrl;
  return (
    event.metaKey === meta &&
    event.ctrlKey === control &&
    event.shiftKey === shift &&
    event.altKey === alt &&
    isKey(event, key)
  );
}
