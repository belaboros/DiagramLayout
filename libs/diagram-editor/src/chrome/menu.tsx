// A menu (WAI-ARIA menu pattern): the drop-downs of the toolbar, the menus of the menu bar and the context menu.
// It takes the focus when it opens; the arrow keys move in it, Escape closes it and gives the focus back.
import type { ComponentChildren, RefObject } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { nextIndex } from "./roving.ts";

type MenuRole = "menuitem" | "menuitemradio" | "menuitemcheckbox";

/** One line of a menu, already bound to what it does. */
export type PopupEntry =
  | {
      type: "item";
      key: string;
      label: string;
      role: MenuRole;
      checked?: boolean;
      disabled?: boolean;
      /** As it is shown, such as "⌘Z". */
      shortcut?: string;
      /** For `aria-keyshortcuts`, such as "Meta+Z". */
      keys?: string;
      className?: string;
      /** The menu stays open after the choice. */
      staysOpen?: boolean;
      onChoose: () => void;
    }
  /** Entries under a heading in the same menu. */
  | {
      type: "group";
      key: string;
      label: string;
      entries: readonly PopupEntry[];
    }
  | {
      type: "submenu";
      key: string;
      label: string;
      disabled?: boolean;
      entries: readonly PopupEntry[];
    }
  | { type: "separator"; key: string };

/** How a menu was closed: with Escape the focus goes back to what opened it; with Tab or a choice it doesn't. */
export type CloseReason = "escape" | "tab" | "chosen";

export interface MenuProps {
  entries: readonly PopupEntry[];
  label: string;
  onClose: (reason: CloseReason) => void;
  /** Keys the menu doesn't use, such as ArrowLeft and ArrowRight in a menu bar. */
  onOtherKey?: (event: KeyboardEvent) => void;
}

const VERTICAL = ["ArrowUp", "ArrowDown"] as const;

/** The menu's own items, not those of an open submenu. */
const itemsOf = (menu: HTMLElement) =>
  [
    ...menu.querySelectorAll<HTMLButtonElement>(
      ":scope > .de-menu-entry > button, :scope > .de-menu-group > .de-menu-entry > button",
    ),
  ].filter((button) => !button.disabled);

function move(menu: HTMLElement, event: KeyboardEvent): boolean {
  const items = itemsOf(menu);
  const at = items.indexOf(event.target as HTMLButtonElement);
  const next = nextIndex(event.key, at, items.length, VERTICAL);
  const item = next === undefined ? undefined : items[next];
  item?.focus();
  return item !== undefined;
}

function onMenuKey(
  menu: HTMLElement,
  event: KeyboardEvent,
  props: MenuProps,
): void {
  // Keys in a submenu are its own.
  if ((event.target as HTMLElement).closest('[role="menu"]') !== menu) return;
  if (move(menu, event)) event.preventDefault();
  else if (event.key === "Escape") {
    event.preventDefault();
    event.stopPropagation();
    props.onClose("escape");
  } else if (event.key === "Tab") props.onClose("tab");
  else props.onOtherKey?.(event);
}

export function Menu(props: Readonly<MenuProps>) {
  const menu = useRef<HTMLDivElement>(null);
  // Before it is painted: a key pressed as soon as it shows goes to the menu.
  useLayoutEffect(() => {
    if (menu.current) itemsOf(menu.current)[0]?.focus();
  }, []);
  return (
    <div
      ref={menu}
      class="de-menu"
      role="menu"
      aria-label={props.label}
      tabindex={-1}
      onKeyDown={(event) => {
        if (menu.current) onMenuKey(menu.current, event, props);
      }}
    >
      {props.entries.map((entry) => (
        <Entry key={entry.key} entry={entry} onClose={props.onClose} />
      ))}
    </div>
  );
}

interface EntryProps {
  entry: PopupEntry;
  onClose: (reason: CloseReason) => void;
}

function Entry({ entry, onClose }: Readonly<EntryProps>) {
  if (entry.type === "separator") return <div role="separator" />;
  if (entry.type === "submenu")
    return <Submenu entry={entry} onClose={onClose} />;
  if (entry.type === "group")
    return (
      <div class="de-menu-group" role="group" aria-label={entry.label}>
        <div class="de-menu-heading" aria-hidden="true">
          {entry.label}
        </div>
        {entry.entries.map((one) => (
          <Entry key={one.key} entry={one} onClose={onClose} />
        ))}
      </div>
    );
  const checked = entry.role === "menuitem" ? undefined : !!entry.checked;
  return (
    <div class="de-menu-entry" role="none">
      <button
        type="button"
        role={entry.role}
        class={entry.className}
        tabindex={-1}
        disabled={entry.disabled}
        aria-checked={checked}
        aria-keyshortcuts={entry.keys}
        onClick={() => {
          if (!entry.staysOpen) onClose("chosen");
          entry.onChoose();
        }}
      >
        <span>{entry.label}</span>
        {entry.shortcut ? (
          <span class="de-shortcut" aria-hidden="true">
            {entry.shortcut}
          </span>
        ) : null}
      </button>
    </div>
  );
}

type SubmenuEntry = Extract<PopupEntry, { type: "submenu" }>;

function Submenu({
  entry,
  onClose,
}: Readonly<{ entry: SubmenuEntry; onClose: EntryProps["onClose"] }>) {
  const [isOpen, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const close = (reason: CloseReason) => {
    setOpen(false);
    if (reason === "escape") button.current?.focus();
    else onClose(reason);
  };
  return (
    <div class="de-menu-entry" role="none">
      <button
        ref={button}
        type="button"
        role="menuitem"
        tabindex={-1}
        disabled={entry.disabled}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        onClick={() => {
          setOpen(!isOpen);
        }}
        onKeyDown={(event) => {
          if (event.key !== "ArrowRight" && event.key !== "Enter") return;
          event.preventDefault();
          event.stopPropagation();
          setOpen(true);
        }}
      >
        <span>{entry.label}</span>
        <span class="de-more" aria-hidden="true">
          ▸
        </span>
      </button>
      {isOpen ? (
        <Menu
          entries={entry.entries}
          label={entry.label}
          onClose={close}
          onOtherKey={(event) => {
            if (event.key === "ArrowLeft") close("escape");
          }}
        />
      ) : null}
    </div>
  );
}

/** Calls back on a press anywhere outside the element, while capturing: the canvas doesn't pass its presses on. */
function usePressOutside(
  element: RefObject<HTMLElement | null>,
  isOn: boolean,
  onPress: () => void,
): void {
  useEffect(() => {
    if (!isOn) return undefined;
    const controller = new AbortController();
    const onPointerDown = ({ target }: Event) => {
      const frame = element.current;
      if (frame && target instanceof Node && frame.contains(target)) return;
      onPress();
    };
    document.addEventListener("pointerdown", onPointerDown, {
      capture: true,
      signal: controller.signal,
    });
    return () => {
      controller.abort();
    };
  });
}

/** Whether a menu is open, and closing it the way it was closed. */
export function usePopup(trigger: RefObject<HTMLElement | null>) {
  const [isOpen, setOpen] = useState(false);
  const close = (reason: CloseReason) => {
    setOpen(false);
    if (reason === "escape") trigger.current?.focus();
  };
  return { isOpen, setOpen, close };
}

/** A container that closes its menu on a press outside it. */
export function PopupFrame({
  className,
  isOpen,
  onOutside,
  style,
  children,
}: Readonly<{
  className: string;
  isOpen: boolean;
  onOutside: () => void;
  /** Where the context menu is. */
  style?: { left: number; top: number };
  children: ComponentChildren;
}>) {
  const frame = useRef<HTMLDivElement>(null);
  usePressOutside(frame, isOpen, onOutside);
  return (
    <div ref={frame} class={className} style={style}>
      {children}
    </div>
  );
}
