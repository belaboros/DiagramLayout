// Roving tab index (WAI-ARIA toolbar and menu bar): the bar is one tab stop, and the arrow keys move between its
// enabled items. The tab indexes are set here, never as props, so that a render keeps the current stop.
import type { RefObject } from "preact";
import { useLayoutEffect } from "preact/hooks";

/** The bar's own controls, not those of an open menu. */
const CONTROLS =
  ":scope > button, :scope > select, :scope > .de-popup > button";

const enabledIn = (bar: HTMLElement) =>
  [...bar.querySelectorAll<HTMLElement>(CONTROLS)].filter(
    (element) => !(element as HTMLButtonElement).disabled,
  );

/** Makes one element the tab stop. */
function stopAt(bar: HTMLElement, stop: HTMLElement | undefined) {
  for (const element of bar.querySelectorAll<HTMLElement>(CONTROLS))
    element.tabIndex = element === stop ? 0 : -1;
}

/** Where a key moves the focus to, from `at` in a list of `count`; undefined for other keys. */
export function nextIndex(
  key: string,
  at: number,
  count: number,
  [back, forward]: readonly [string, string],
): number | undefined {
  if (key === forward) return (at + 1) % count;
  if (key === back) return (at - 1 + count) % count;
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  return undefined;
}

const HORIZONTAL = ["ArrowLeft", "ArrowRight"] as const;

/** Keeps one enabled item the tab stop; the returned handler goes on the bar's `onKeyDown`. */
export function useRoving(bar: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const element = bar.current;
    if (!element) return;
    const items = enabledIn(element);
    const current = items.find((item) => item.tabIndex === 0) ?? items[0];
    stopAt(element, current);
  });
  return (event: KeyboardEvent) => {
    const element = bar.current;
    const target = event.target as HTMLElement;
    if (!element || target.closest('[role="menu"]')) return;
    const items = enabledIn(element);
    const at = items.indexOf(target);
    const next = nextIndex(event.key, at, items.length, HORIZONTAL);
    const item = next === undefined || at < 0 ? undefined : items[next];
    if (!item) return;
    event.preventDefault();
    stopAt(element, item);
    item.focus();
  };
}

/** Moves the tab stop to an item that got the focus another way, such as a click. */
export function onFocusIn(event: FocusEvent): void {
  const bar = event.currentTarget as HTMLElement;
  const target = event.target as HTMLElement;
  if (enabledIn(bar).includes(target)) stopAt(bar, target);
}
