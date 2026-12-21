// The menu bar (FR-15, FR-16): the menus, then host items without a menu, then the status texts. A toggle is a
// checked entry, a drop-down or picker a submenu with its value marked, and Layout's algorithms radio entries.
import { useRef, useState } from "preact/hooks";
import type {
  ItemContext,
  MenuEntry,
  ShownItem,
  ShownMenu,
} from "../items/types.ts";
import {
  ariaKeys,
  choiceEntries,
  shortcutText,
  ToolbarItem,
  type Run,
} from "./item.tsx";
import { Menu, PopupFrame, type PopupEntry } from "./menu.tsx";
import { onFocusIn, useRoving } from "./roving.ts";

const shortcutOf = (item: ShownItem) => ({
  shortcut: shortcutText(item.shortcut),
  keys: ariaKeys(item.shortcut),
});

/**
 * One shown item as a menu entry. In a context menu, `context` is what was right-clicked; a chosen value goes with
 * it.
 */
export function itemEntry(
  item: ShownItem,
  run: Run,
  key: string,
  context?: ItemContext,
): PopupEntry {
  const { id, label, disabled, kind } = item;
  if (kind === "dropdown" || kind === "picker")
    return {
      type: "submenu",
      key,
      label,
      disabled,
      entries: choiceEntries(item, ({ value }) => {
        run(id, context ? { ...context, value } : value);
      }),
    };
  return {
    type: "item",
    key,
    label,
    disabled,
    role: kind === "toggle" ? "menuitemcheckbox" : "menuitem",
    checked: kind === "toggle" ? !!item.pressed : undefined,
    className: item.className,
    ...shortcutOf(item),
    onChoose: () => {
      run(id, context);
    },
  };
}

function toPopup(entry: MenuEntry, index: number, run: Run): PopupEntry {
  const key = String(index);
  if (entry.type === "separator") return { type: "separator", key };
  if (entry.type === "item") return itemEntry(entry.item, run, key);
  const { item, choice, checked } = entry;
  return {
    type: "item",
    key,
    label: choice.label,
    role: "menuitemradio",
    checked,
    disabled: item.disabled,
    onChoose: () => {
      run(item.id, choice.value);
    },
  };
}

const OPEN_KEYS = new Set(["ArrowDown", "Enter", " "]);

interface BarMenuProps {
  menu: ShownMenu;
  run: Run;
  isOpen: boolean;
  /** Opens this menu, or with undefined closes it. */
  onOpen: (id: string | undefined) => void;
  /** Opens the menu `step` places away. */
  onStep: (step: number) => void;
}

function BarMenu(props: Readonly<BarMenuProps>) {
  const { menu, run, isOpen, onOpen } = props;
  const trigger = useRef<HTMLButtonElement>(null);
  const entries = menu.entries.map((entry, i) => toPopup(entry, i, run));
  return (
    <PopupFrame
      className="de-popup"
      isOpen={isOpen}
      onOutside={() => {
        onOpen(undefined);
      }}
    >
      <button
        ref={trigger}
        type="button"
        role="menuitem"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        onClick={() => {
          onOpen(isOpen ? undefined : menu.id);
        }}
        onKeyDown={(event) => {
          // Enter here too, not as a click: a click would close an open menu.
          if (!OPEN_KEYS.has(event.key)) return;
          event.preventDefault();
          onOpen(menu.id);
        }}
      >
        {menu.label}
      </button>
      {isOpen ? (
        <Menu
          entries={entries}
          label={menu.label}
          onClose={(reason) => {
            onOpen(undefined);
            if (reason === "escape") trigger.current?.focus();
          }}
          onOtherKey={(event) => {
            if (event.key === "ArrowRight") props.onStep(1);
            if (event.key === "ArrowLeft") props.onStep(-1);
          }}
        />
      ) : null}
    </PopupFrame>
  );
}

interface MenuBarProps {
  menus: readonly ShownMenu[];
  bar: readonly ShownItem[];
  status: readonly ShownItem[];
  run: Run;
}

export function MenuBar({ menus, bar, status, run }: Readonly<MenuBarProps>) {
  const element = useRef<HTMLDivElement>(null);
  const onKeyDown = useRoving(element);
  const [openId, setOpenId] = useState<string>();
  if (menus.length + bar.length + status.length === 0) return null;
  const step = (from: number, by: number) => {
    const next = menus[(from + by + menus.length) % menus.length];
    setOpenId(next?.id);
    const buttons = element.current?.querySelectorAll<HTMLElement>(
      ":scope > .de-popup > button",
    );
    if (buttons) for (const button of buttons) button.tabIndex = -1;
    const trigger = buttons?.[(from + by + menus.length) % menus.length];
    if (trigger) trigger.tabIndex = 0;
  };
  return (
    <div
      ref={element}
      class="de-menubar"
      role="menubar"
      aria-label="Diagram menus"
      onKeyDown={onKeyDown}
      onFocusIn={onFocusIn}
    >
      {menus.map((menu, i) => (
        <BarMenu
          key={menu.id}
          menu={menu}
          run={run}
          isOpen={openId === menu.id}
          onOpen={setOpenId}
          onStep={(by) => {
            step(i, by);
          }}
        />
      ))}
      {[...bar, ...status].map((item) => (
        <ToolbarItem key={item.id} item={item} run={run} />
      ))}
    </div>
  );
}
