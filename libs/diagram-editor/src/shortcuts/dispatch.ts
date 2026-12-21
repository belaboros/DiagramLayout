// One listener for the whole page (FR-19, FR-24): a shortcut goes to the editor the user last clicked or focused
// in, or to the one added last. Not while the focus is in a text field, and only for an item that is shown and
// enabled; only then is the browser's own action for the keys blocked.
import type { ShownItem } from "../items/types.ts";
import { isMac } from "../view/selection.ts";
import { matchesShortcut } from "./parse.ts";

/** One editor, as the shortcuts see it. */
export interface ShortcutTarget {
  /** Whether a node is inside the editor. */
  contains: (node: Node) => boolean;
  /** The items that are not hidden: built-in ones and the host's. */
  items: () => readonly ShownItem[];
  run: (id: string) => void;
}

const targets: ShortcutTarget[] = [];
let active: ShortcutTarget | undefined;

const NOT_TEXT = new Set([
  "button",
  "checkbox",
  "radio",
  "submit",
  "reset",
  "range",
  "color",
  "file",
  "image",
]);

function isEditable(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  if (target.closest('[contenteditable]:not([contenteditable="false"])'))
    return true;
  if (target instanceof HTMLInputElement) return !NOT_TEXT.has(target.type);
  return (
    target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement
  );
}

/** The item these keys belong to: a host item wins over a built-in one (FR-19). */
function itemFor(
  event: KeyboardEvent,
  items: readonly ShownItem[],
): ShownItem | undefined {
  const mac = isMac();
  const matching = items.filter(
    ({ kind, shortcut }) =>
      (kind === "button" || kind === "toggle") &&
      shortcut !== undefined &&
      matchesShortcut(event, shortcut, mac),
  );
  return matching.find(({ builtIn }) => !builtIn) ?? matching[0];
}

function onKeyDown(event: KeyboardEvent) {
  const target = active ?? targets.at(-1);
  if (!target || event.defaultPrevented || isEditable(event.target)) return;
  const item = itemFor(event, target.items());
  if (!item || item.disabled) return;
  event.preventDefault();
  target.run(item.id);
}

function onActivate(event: Event) {
  const node = event.target;
  if (!(node instanceof Node)) return;
  active = targets.find((target) => target.contains(node)) ?? active;
}

const LISTENERS = [
  ["keydown", onKeyDown, false],
  ["pointerdown", onActivate, true],
  ["focusin", onActivate, true],
] as const;

function listen(on: boolean) {
  for (const [type, listener, capture] of LISTENERS) {
    if (on) document.addEventListener(type, listener as EventListener, capture);
    else document.removeEventListener(type, listener as EventListener, capture);
  }
}

/** Turns an editor's shortcuts on; the returned function turns them off, and the page listener with the last one. */
export function registerShortcuts(target: ShortcutTarget): () => void {
  if (targets.length === 0) listen(true);
  targets.push(target);
  return () => {
    const index = targets.indexOf(target);
    if (index < 0) return;
    targets.splice(index, 1);
    if (active === target) active = undefined;
    if (targets.length === 0) listen(false);
  };
}
